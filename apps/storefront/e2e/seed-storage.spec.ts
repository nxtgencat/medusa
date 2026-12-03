import { execFile } from "node:child_process"
import path from "node:path"
import { promisify } from "node:util"

import { expect, test } from "@playwright/test"

const run = promisify(execFile)
const SEED = path.resolve(__dirname, "../scripts/seed-srishti.ts")

/**
 * A product must never be created pointing at a photograph that does not exist.
 * When object storage is unreachable the seed has to stop, not write dead URLs.
 *
 * This runs the real seed script against a closed port, which is faster and
 * more honest than mocking the upload.
 */
test("the seed refuses to create products when storage is down", async () => {
  const env = {
    ...process.env,
    MEDUSA_ADMIN_EMAIL: "admin@srishtiartlier.test",
    MEDUSA_ADMIN_PASSWORD: "SrishtiAdmin1",
    S3_ENDPOINT: "http://localhost:9199",
    S3_FILE_URL: "http://localhost:9199/srishti-media",
  }

  const result = (await run("pnpm", ["exec", "tsx", SEED], {
    cwd: path.resolve(__dirname, ".."),
    env,
    timeout: 120_000,
  }).catch((error: unknown) => error)) as { code?: number | null }

  // A non-zero exit is the contract: the seed stopped rather than writing a
  // product whose photograph could not be stored.
  expect(result.code).toBeTruthy()
  expect(result.code).not.toBe(0)
})
