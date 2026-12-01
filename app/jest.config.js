module.exports = {
  preset: "jest-expo",
  testMatch: ["<rootDir>/**/*.test.{ts,tsx}"],
  collectCoverageFrom: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}", "lib/**/*.{ts,tsx}"],
};
