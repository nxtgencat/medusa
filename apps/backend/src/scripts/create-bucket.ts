import { MedusaContainer } from "@medusajs/framework/types"
import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  S3Client,
} from "@aws-sdk/client-s3"

/**
 * Creates the RustFS bucket and grants anonymous read.
 *
 * RustFS is S3-compatible, so the standard SDK is the only client needed.
 * Idempotent: an existing bucket is kept and the policy is re-applied, which
 * is the state a fresh volume and an existing one should both end in.
 *
 * The bucket must be publicly readable because product images are served
 * straight from it to the storefront. Writes stay restricted to the
 * credentials in the environment.
 */
export default async function createBucket({ container }: { container: MedusaContainer }) {
  const logger = container.resolve("logger")

  /*
   * An environment variable that is present but empty is the normal state of a
   * first deploy whose .env has not been filled in yet. `??` would keep the
   * empty string and the SDK would sign with no access key, failing with
   * "a non-empty Access Key (AKID) must be provided". Treating blank as unset
   * is what makes the defaults below actually apply.
   */
  const env = (name: string) => process.env[name]?.trim() || undefined

  const endpoint = env("S3_ENDPOINT") ?? "http://rustfs:9000"
  const bucket = env("S3_BUCKET") ?? "srishti-media"

  const client = new S3Client({
    endpoint,
    region: env("S3_REGION") ?? "us-east-1",
    credentials: {
      accessKeyId: env("S3_ACCESS_KEY_ID") ?? "rustfsadmin",
      secretAccessKey: env("S3_SECRET_ACCESS_KEY") ?? "rustfsadmin",
    },
    forcePathStyle: true,
  })

  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }))
    logger.info(`bucket "${bucket}" already exists`)
  } catch {
    await client.send(new CreateBucketCommand({ Bucket: bucket }))
    logger.info(`created bucket "${bucket}" at ${endpoint}`)
  }

  await client.send(
    new PutBucketPolicyCommand({
      Bucket: bucket,
      Policy: JSON.stringify({
        Version: "2012-10-17",
        Statement: [
          {
            Sid: "PublicReadForProductMedia",
            Effect: "Allow",
            Principal: { AWS: ["*"] },
            Action: ["s3:GetObject"],
            Resource: [`arn:aws:s3:::${bucket}/*`],
          },
        ],
      }),
    })
  )
  logger.info(`bucket "${bucket}" is publicly readable`)
}
