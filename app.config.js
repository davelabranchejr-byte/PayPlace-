const { withEntitlementsPlist, withInfoPlist, withAppDelegate } = require('expo/config-plugins');
const { withMetaAttribution } = require('./scripts/meta-attribution-config.cjs');

// Annie schedules reminders on this device; PayPlace does not register for APNs.
// expo-notifications adds the push entitlement even when background remote
// notifications are disabled. Remove it after the package's config plugin runs
// so local reminders work with the existing App Store provisioning profile.
function withLocalNotificationsOnly(config) {
  return withEntitlementsPlist(config, (mod) => {
    delete mod.modResults['aps-environment'];
    return mod;
  });
}


function withPayPlaceWindowScene(config) {
  config = withInfoPlist(config, (mod) => {
    mod.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [{
          UISceneConfigurationName: 'PayPlace',
          UISceneDelegateClassName: 'PayPlaceSceneDelegate',
        }],
      },
    };
    return mod;
  });

  return withAppDelegate(config, (mod) => {
    const source = mod.modResults.contents;
    if (source.includes('@objc(PayPlaceSceneDelegate)')) return mod;
    // Keep Expo's factory initialization and app delegate subscribers. Only
    // defer the creation of their window until UIKit connects a window scene.
    const oldStartup = /window = UIWindow\(frame: UIScreen\.main\.bounds\)\s+factory\.startReactNative\(\s*withModuleName: "main",\s*in: window,\s*launchOptions: launchOptions\s*\)/;
    if (mod.modResults.language !== 'swift' || !oldStartup.test(source)) {
      throw new Error('Review the Expo AppDelegate template before applying the window scene migration.');
    }
    mod.modResults.contents = source.replace(oldStartup, 'startupOptions = launchOptions')
      .replace('var window: UIWindow?', 'var window: UIWindow?\n  var startupOptions: [UIApplication.LaunchOptionsKey: Any]?') + `

@objc(PayPlaceSceneDelegate)
class PayPlaceSceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
             options connectionOptions: UIScene.ConnectionOptions) {
    guard let windowScene = scene as? UIWindowScene,
          let app = UIApplication.shared.delegate as? AppDelegate,
          let factory = app.reactNativeFactory else { return }

    let window = UIWindow(windowScene: windowScene)
    self.window = window
    app.window = window

    var options = app.startupOptions ?? [:]
    app.startupOptions = nil
    if let context = connectionOptions.urlContexts.first {
      options[.url] = context.url
      if let source = context.options.sourceApplication {
        options[.sourceApplication] = source
      }
    }
    if let activity = connectionOptions.userActivities.first {
      options[.userActivityDictionary] = ["UIApplicationLaunchOptionsUserActivityKey": activity]
    }
    factory.startReactNative(withModuleName: "main", in: window, launchOptions: options)
    window.makeKeyAndVisible()
  }

  func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
    guard let app = UIApplication.shared.delegate as? AppDelegate else { return }
    for context in contexts {
      var options: [UIApplication.OpenURLOptionsKey: Any] = [.openInPlace: context.options.openInPlace]
      if let source = context.options.sourceApplication { options[.sourceApplication] = source }
      _ = app.application(UIApplication.shared, open: context.url, options: options)
    }
  }

  func scene(_ scene: UIScene, continue activity: NSUserActivity) {
    guard let app = UIApplication.shared.delegate as? AppDelegate else { return }
    _ = app.application(UIApplication.shared, continue: activity, restorationHandler: { _ in })
  }
}
`;
    return mod;
  });
}

module.exports = ({ config }) => withMetaAttribution({
  ...config,
  // Use the build number from app.json; the signed archive may receive an explicitly approved unused number.
  ios: { ...config.ios },
  // Entitlement mods run in reverse registration order: register this first
  // so it removes the APNs entitlement after all package mods have finished.
  plugins: [withLocalNotificationsOnly, withPayPlaceWindowScene, ...(config.plugins || [])],
});
