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
  const endpoint = process.env.S3_ENDPOINT ?? "http://localhost:9100"
  const bucket = process.env.S3_BUCKET ?? "srishti-media"

  const client = new S3Client({
    endpoint,
    region: process.env.S3_REGION ?? "us-east-1",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "rustfsadmin",
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "rustfsadmin",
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
