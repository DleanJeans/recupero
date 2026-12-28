const { withEntitlementsPlist } = require('expo/config-plugins');

/**
 * Takes out the push entitlement that expo-notifications adds, which a free Apple account can't sign. Notifications
 * the app schedules itself (reminders, timers, check-ins) don't need it.
 */
module.exports = function withoutPush(config) {
  return withEntitlementsPlist(config, (config) => {
    delete config.modResults['aps-environment'];
    return config;
  });
};
