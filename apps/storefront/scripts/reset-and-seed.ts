/**
 * Wipes the commerce database and rebuilds it with Srishti data only.
 *
 *   cd apps/storefront
 *   pnpm run reset:catalogue -- --yes
 *
 * What it does, in order:
 *   1. drops and recreates the public schema (the backend must be stopped:
 *      a live server holds pooled connections and prepared statements)
 *   2. runs migrations, which now seed only store/region/currency/channel/
 *      shipping/tax and the publishable key — no products
 *   3. creates the admin user
 *   4. writes the new publishable key into apps/storefront/.env.local
 *   5. creates the RustFS bucket and its public-read policy
 *   6. installs the SHIPFREE promotion
 *   7. seeds the catalogue, uploading every photograph
 *   8. asserts the result
 *
 * Step 4 is not optional: a wiped database has a new publishable key, and
 * every Store API call fails until the storefront is using it.
 */
import { execFileSync, spawn } from "node:child_process"
import fs from "node:fs"
import path from "node:path"

const ROOT = path.resolve(process.cwd(), "../..")
const BACKEND = path.join(ROOT, "apps", "backend")
const STOREFRONT = path.join(ROOT, "apps", "storefront")

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const EMAIL = process.env.MEDUSA_ADMIN_EMAIL
const PASSWORD = process.env.MEDUSA_ADMIN_PASSWORD
const PG_CONTAINER = process.env.POSTGRES_CONTAINER || "dtc-postgres"
const DB_NAME = process.env.DB_NAME || "medusa-backend"

const run = (command: string, args: string[], cwd: string) => {
  execFileSync(command, args, { cwd, stdio: "inherit", shell: process.platform === "win32" })
}

const psql = (sql: string) => {
  execFileSync(
    "docker",
    ["exec", PG_CONTAINER, "psql", "-U", "medusa", "-d", DB_NAME, "-c", sql],
    { stdio: "inherit" }
  )
}

const requireEnv = (name: string, value: string | undefined): string => {
  if (!value) {
    throw new Error(`${name} is required, e.g. ${name}=... pnpm run reset:catalogue -- --yes`)
  }
  return value
}

/** Poll until the backend answers, or give up with a useful message. */
const waitForBackend = async (timeoutMs = 180_000) => {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    if (await isBackendUp()) return
    await new Promise((resolve) => setTimeout(resolve, 2000))
  }
  throw new Error(
    `The backend did not become healthy at ${BACKEND_URL} within ${timeoutMs / 1000}s`
  )
}

const isBackendUp = async (): Promise<boolean> => {
  try {
    const response = await fetch(`${BACKEND_URL}/health`)
    return response.ok
  } catch {
    return false
  }
}

/** Stop whatever is serving the backend port, on any OS. */
const stopAnyBackend = async () => {
  try {
    if (process.platform === "win32") {
      const out = execFileSync("netstat", ["-ano"], { encoding: "utf8" })
      const pids = new Set<string>()
      for (const line of out.split("\n")) {
        if (!/:9000\s/.test(line) || !/LISTEN/i.test(line)) continue
        const parts = line.trim().split(/\s+/)
        const pid = parts[parts.length - 1]
        if (pid && pid !== "0") pids.add(pid)
      }
      for (const pid of pids) {
        execFileSync("taskkill", ["/pid", pid, "/T", "/F"], { stdio: "ignore" })
      }
    } else {
      execFileSync("sh", ["-c", "lsof -ti :9000 | xargs -r kill -9"], { stdio: "ignore" })
    }
  } catch {
    // Nothing to stop.
  }
  await new Promise((resolve) => setTimeout(resolve, 3000))
}

/** The backend this script starts, so it can stop it again. */
let backendProcess: ReturnType<typeof spawn> | null = null

async function main() {
  if (!process.argv.includes("--yes")) {    console.error(
      [
        "This deletes every cart, order, customer and product in the database.",
        "Re-run with --yes when you mean it:",
        "",
        "  pnpm run reset:catalogue -- --yes",
      ].join("\n")
    )
    process.exit(1)
  }

  const email = requireEnv("MEDUSA_ADMIN_EMAIL", EMAIL)
  const password = requireEnv("MEDUSA_ADMIN_PASSWORD", PASSWORD)

  console.log("1/9 Dropping the public schema")
  // A dev server holding pooled connections and prepared statements makes a
  // schema drop fail. Anything already on the port is stopped first; the
  // script starts its own copy for the steps that need the Admin API.
  if (await isBackendUp()) {
    console.log("    stopping the backend already on the port")
    await stopAnyBackend()
  }
  psql("drop schema public cascade; create schema public;")

  console.log("2/9 Running migrations")
  run("pnpm", ["exec", "medusa", "db:migrate"], BACKEND)

  console.log("3/9 Creating the admin user")
  run("pnpm", ["exec", "medusa", "user", "-e", email, "-p", password], BACKEND)

  // These two run through `medusa exec`, which rewrites `.medusa`. They must
  // finish before a dev server starts, or the server watches its own build
  // directory and falls over mid-run.
  console.log("4/9 Creating the media bucket")
  run("pnpm", ["exec", "medusa", "exec", "./src/scripts/create-bucket.ts"], BACKEND)

  console.log("5/9 Installing the free-delivery promotion")
  run("pnpm", ["exec", "medusa", "exec", "./src/scripts/install-free-shipping.ts"], BACKEND)

  console.log("6/9 Reading the new publishable key")
  // Read from the database rather than the Admin API: a wiped install has a
  // fresh key, and no server needs to be running to read it.
  const publishableKey = execFileSync(
    "docker",
    [
      "exec",
      PG_CONTAINER,
      "psql",
      "-U",
      "medusa",
      "-d",
      DB_NAME,
      "-t",
      "-A",
      "-c",
      "select token from api_key where type = 'publishable' limit 1;",
    ],
    { encoding: "utf8" }
  ).trim()

  if (!publishableKey) {
    throw new Error("No publishable key was created by the migration")
  }

  const envPath = path.join(STOREFRONT, ".env.local")
  const envSource = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : ""
  const nextEnv = /^NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=/m.test(envSource)
    ? envSource.replace(
        /^NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=.*$/m,
        `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=${publishableKey}`
      )
    : `${envSource}\nNEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=${publishableKey}\n`
  fs.writeFileSync(envPath, nextEnv, "utf8")
  console.log("    wrote the key to apps/storefront/.env.local")

  console.log("7/9 Starting the backend")
  const server = spawn("pnpm", ["run", "dev"], {
    cwd: BACKEND,
    stdio: "ignore",
    detached: false,
    shell: process.platform === "win32",
    env: { ...process.env, NODE_ENV: "development" },
  })
  backendProcess = server
  await waitForBackend()

  const loginResponse = await fetch(`${BACKEND_URL}/auth/user/emailpass`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  })
  if (!loginResponse.ok) {
    throw new Error(`Admin login failed (${loginResponse.status})`)
  }
  const { token } = (await loginResponse.json()) as { token: string }
  const auth = { authorization: `Bearer ${token}` }

  console.log("8/9 Seeding the catalogue")
  // The seed needs the key in its own environment, not only in the file.
  process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY = publishableKey
  run("pnpm", ["run", "seed:catalogue"], STOREFRONT)

  console.log("9/9 Verifying")
  // The verification talks to the Admin API, so it must run before the backend
  // this script started is stopped in the cleanup below.
  const productsResponse = await fetch(
    `${BACKEND_URL}/admin/products?limit=100&fields=handle,thumbnail`,
    { headers: auth }
  )
  const { products } = (await productsResponse.json()) as {
    products: { handle: string; thumbnail: string | null }[]
  }

  const starter = ["t-shirt", "sweatshirt", "sweatpants", "shorts"]
  const leaked = products.filter((product) => starter.includes(product.handle))
  if (leaked.length > 0) {
    throw new Error(
      `Starter apparel came back: ${leaked.map((product) => product.handle).join(", ")}`
    )
  }

  const withoutStorage = products.filter(
    (product) => !product.thumbnail || !product.thumbnail.startsWith("http://localhost:9100/")
  )
  if (withoutStorage.length > 0) {
    throw new Error(
      `Products without a RustFS photograph: ${withoutStorage
        .map((product) => product.handle)
        .join(", ")}`
    )
  }

  console.log(`\nDone. ${products.length} products, all photographed, no starter data.`)
  console.log("Restart the storefront so it picks up the new publishable key.")
}

/** Stop the backend this script started; a leaked process would block port 9000. */
const stopBackend = () => {
  if (!backendProcess || backendProcess.killed) return
  try {
    if (process.platform === "win32") {
      execFileSync("taskkill", ["/pid", String(backendProcess.pid), "/T", "/F"], {
        stdio: "ignore",
      })
    } else {
      backendProcess.kill("SIGTERM")
    }
  } catch {
    // Already gone.
  }
}

main()
  .then(() => {
    console.log(
      "The backend this script started has been stopped. Start it again with: pnpm run dev (in apps/backend)"
    )
    stopBackend()
  })
  .catch((error) => {
    stopBackend()
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  })
