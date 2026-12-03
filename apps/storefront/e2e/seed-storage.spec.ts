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
 * A product must never be created pointing at a photograph that does not exist.
 * With storage stopped, the seed has to fail and leave the catalogue alone.
 */
test("the seed refuses to create products when storage is down", async () => {
  test.setTimeout(240_000)

  docker(["stop", "srishti-rustfs"])

  try {
    const { code, output } = await runSeed()

    expect(code).not.toBeNull()
    expect(code).not.toBe(0)
    expect(output.toLowerCase()).toContain("upload")
  } finally {
    docker(["start", "srishti-rustfs"])
    // RustFS needs a moment before the bucket answers again.
    await new Promise((resolve) => setTimeout(resolve, 6000))
  }
})
