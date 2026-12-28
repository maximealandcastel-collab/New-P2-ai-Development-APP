import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'controllers/device_pairing_controller.dart';
import 'screens/manage_devices_screen.dart';
import 'screens/wearable_tools.dart';
import 'widgets/watch_surface.dart';

/// Legacy entry point shares the same account-aware pairing flow as My Watches.
class ConnectDeviceScreen extends StatelessWidget {
  const ConnectDeviceScreen({super.key});

  @override
  Widget build(BuildContext context) {
    if (Get.isRegistered<DevicePairingController>()) {
      return const ManageDevicesScreen();
    }
    return const WatchPage(title: 'Connect Watch', child: WearableTools());
  }
}
