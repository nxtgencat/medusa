/**
 * The storefront starts without any required environment variable.
 *
 * The publishable key is fetched from the backend at run time (see
 * lib/config.ts), so there is nothing here to validate. A missing value means
 * an empty catalogue and a clear error in the logs, never a container that
 * refuses to boot and restart-loops.
 */
module.exports = function checkEnvVariables() {};
