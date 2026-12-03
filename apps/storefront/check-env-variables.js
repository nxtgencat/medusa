const c = require("ansi-colors");

const requiredEnvs = [
  {
    key: "NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY",
    description:
      "The storefront needs it to read the catalogue. Get it from the admin at Settings -> Publishable API Keys.",
  },
];

/**
 * Warns about a missing publishable key instead of refusing to start.
 *
 * The key is created by the backend's bootstrap script, which needs the
 * database, which needs the container running. Exiting here made the
 * storefront crash-loop before that script could ever run, so a fresh deploy
 * could not boot at all.
 *
 * Starting without it is safe: every catalogue request fails with a clear
 * error in the logs, and the storefront shows its shell with empty shelves.
 * Set the key and restart once the bootstrap has run.
 */
function checkEnvVariables() {
  const missingEnvs = requiredEnvs.filter(function (env) {
    c;
    return !process.env[env.key];
  });

  if (missingEnvs.length > 0) {
    console.warn(
      c.yellow.bold("\n⚠️  Missing environment variables\n")
    );

    missingEnvs.forEach(function (env) {
      console.warn(c.yellow(`  ${c.bold(env.key)}`));
      if (env.description) {
        console.warn(c.dim(`    ${env.description}\n`));
      }
    });

    console.warn(
      c.yellow(
        "Starting anyway. The catalogue will be empty until this is set.\n" +
          "On a fresh deployment, run the setup script first:\n" +
          "  ./deploy-clean.sh\n" +
          "It prints the key. Put it in the environment, then redeploy.\n"
      )
    );
  }
}

module.exports = checkEnvVariables;
