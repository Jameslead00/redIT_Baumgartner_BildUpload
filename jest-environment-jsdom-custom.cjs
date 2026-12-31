// jest-environment-jsdom-custom.cjs
const { TestEnvironment: JsdomEnvironment } = require('jest-environment-jsdom');

class JsdomCustomEnvironment extends JsdomEnvironment {
  constructor(config, options) {
    // Ensure testEnvironmentOptions exists to prevent JSDOM errors
    const projectConfig = config.projectConfig;
    if (!projectConfig.testEnvironmentOptions) projectConfig.testEnvironmentOptions = {};
    if (typeof projectConfig.testEnvironmentOptions.html === 'undefined') {
      projectConfig.testEnvironmentOptions.html = '<!DOCTYPE html>';
    }
    // Optionally set a default userAgent or other options:
    if (typeof projectConfig.testEnvironmentOptions.userAgent === 'undefined') {
      projectConfig.testEnvironmentOptions.userAgent = 'node';
    }
    // localStorage/sessionStorage require a non-opaque origin (i.e., a real URL)
    if (typeof projectConfig.testEnvironmentOptions.url === 'undefined') {
      projectConfig.testEnvironmentOptions.url = 'http://localhost/';
    }

    // Call parent constructor with the normalized config
    super(config, options);
  }
}

module.exports = JsdomCustomEnvironment;