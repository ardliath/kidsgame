# Driving Game for iPhone and iPad

Open [DrivingGame.xcodeproj](DrivingGame.xcodeproj) in Xcode. The app supports iOS and iPadOS 17 or later, in landscape.

## Install using Xcode

1. Connect and unlock the iPhone or iPad.
2. Select the DrivingGame target, then Signing & Capabilities. Confirm automatic signing is enabled and your Apple development team is selected.
3. Choose the device in Xcode's run destination menu and click Run.
4. If prompted on the device, enable Developer Mode and complete Apple's developer trust steps.

You can also install the signed development build (`DerivedData/DrivingGame.ipa`, if present). In Xcode, open Window → Devices and Simulators, select your device, and use the plus button in Installed Apps to select the IPA. The development provisioning profile must include the device.

## Playing the game

The installed app launches directly from the Home Screen. It loads the game from https://ardliath.github.io/kidsgame/ using WebKit, so GitHub Pages deployments update the game on the next launch without rebuilding the iOS app. An internet connection is required to load the game.

The app has its own persistent web storage. Safari's existing saves and the saves on other devices are separate. Game progress is retained across normal app launches and game deployments.
