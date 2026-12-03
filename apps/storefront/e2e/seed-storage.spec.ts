import { execFileSync, spawn } from "node:child_process"
import path from "node:path"

import { expect, test } from "@playwright/test"

const SEED = path.resolve(__dirname, "../scripts/seed-srishti.ts")
const CWD = path.resolve(__dirname, "..")

/**
 * Run the real seed and resolve with its exit code and output.
 *
 * The upload is performed by the backend, so the only honest way to make
 * storage fail is to stop storage: pointing an env var at a closed port here
 * would change nothing, because the seed talks to the Admin API.
 */
function runSeed(): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve) => {
    const child = spawn("pnpm", ["exec", "tsx", SEED], {
      cwd: CWD,
      shell: process.platform === "win32",
      env: {
        ...process.env,
        MEDUSA_ADMIN_EMAIL: "admin@srishtiartlier.test",
        MEDUSA_ADMIN_PASSWORD: "SrishtiAdmin1",
      },
      stdio: ["ignore", "pipe", "pipe"],
    })

    let output = ""
    child.stdout?.on("data", (chunk) => {
      output += String(chunk)
    })
    child.stderr?.on("data", (chunk) => {
      output += String(chunk)
    })

    child.on("close", (code) => resolve({ code, output }))
    child.on("error", () => resolve({ code: -1, output }))
  })
}

const docker = (args: string[]) =>
  execFileSync("docker", args, { encoding: "utf8", stdio: "pipe" })

/**
 * Find the object-storage container by image rather than by a fixed name.
 *
 * The name differs between the local stack (`srishti_rustfs`) and an older
 * one (`srishti-rustfs`), and a hardcoded name turns this regression test into
 * a failure about Docker instead of about the seed.
 */
function storageContainer(): string {
  const ids = docker([
    "ps",
    "--filter",
    "ancestor=rustfs/rustfs:latest",
    "--format",
    "{{.Names}}",
  ])
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  if (!ids[0]) {
    throw new Error(
      "No RustFS container is running; start the stack before this test."
    )
  }

  return ids[0]
}

/**
 * A product must never point at a photograph that does not exist.
 *
 * There are two ways the seed could break that promise, and both are covered
 * here. On a redeploy the products already hold bucket URLs, so the seed must
 * reuse them and never touch storage: stopping RustFS must leave a run
 * successful and the stored thumbnails unchanged. On a first run there is
 * nothing to reuse, so the seed must fail rather than create a product whose
 * picture 404s.
 */
test("a redeploy never needs storage, and a first run refuses to fake it", async () => {
  test.setTimeout(300_000)

  const container = storageContainer()

  const thumbnails = () =>
    docker([
      "exec",
      "srishti_postgres",
      "psql",
      "-U",
      "medusa",
      "-d",
      "medusa-store",
      "-t",
      "-A",
      "-c",
      "select handle || '=' || coalesce(thumbnail, '') from product order by handle;",
    ]).trim()

  const before = thumbnails()
  expect(before.length).toBeGreaterThan(0)

  docker(["stop", container])

  try {
    // 1. A redeploy with storage down must still succeed and change nothing.
    const repeat = await runSeed()
    expect(repeat.code, repeat.output).toBe(0)
    expect(thumbnails()).toBe(before)

    // 2. With no stored photograph to reuse, the upload is the only way
    //    through, and it must fail loudly instead of writing a dead URL.
    //    `thumbnail` is the field the seed reads; `images` is an image table,
    //    not a column on `product`.
    docker([
      "exec",
      "srishti_postgres",
      "psql",
      "-U",
      "medusa",
      "-d",
      "medusa-store",
      "-c",
      "update product set thumbnail = null;",
    ])

    const first = await runSeed()
    expect(first.code).not.toBe(0)
    expect(first.output.toLowerCase()).toContain("upload")
  } finally {
    /*
     * Restart by id, not by the name captured earlier. Docker may replace the
     * container (Compose has `restart: always`), and `docker start <old name>`
     * then fails with "No such container", masking the real result.
     */
    const running = docker([
      "ps",
      "-a",
      "--filter",
      "ancestor=rustfs/rustfs:latest",
      "--format",
      "{{.Names}}",
    ])
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)

    if (!running.includes(container)) {
      docker([
        "compose",
        "-f",
        "docker-compose.yml",
        "up",
        "-d",
        "rustfs",
      ])
    } else {
      docker(["start", container])
    }

    /*
     * Wait for the bucket to answer, rather than sleeping a guessed number of
     * seconds. Restoring the catalogue is the whole point of this block, and a
     * short sleep makes it fail for a reason that has nothing to do with the
     * seed.
     */
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const health = docker([
        "inspect",
        "--format",
        "{{.State.Health.Status}}",
        container,
      ]).trim()

      if (health === "healthy") break

      await new Promise((resolve) => setTimeout(resolve, 3000))
    }

    /*
     * The backend keeps a pooled S3 client. After the bucket was stopped those
     * connections are dead, and the first upload through them fails with a 500
     * even though the bucket is back. Restarting the backend gives it a fresh
     * client, which is also what a real redeploy does.
     */
    docker(["restart", "srishti_medusa"])

    for (let attempt = 0; attempt < 60; attempt += 1) {
      try {
        docker([
          "exec",
          "srishti_medusa",
          "wget",
          "-qO-",
          "http://127.0.0.1:9000/health",
        ])
        break
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 3000))
      }
    }

    // Put the real URLs back from the bucket, now that it is reachable.
    const restored = await runSeed()
    expect(restored.code, restored.output).toBe(0)
  }
})
