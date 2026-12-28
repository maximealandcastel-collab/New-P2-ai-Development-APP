import '../screens/wearable_tools.dart';
import 'watch_surface.dart';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/features/user/connect_device/domain/constants/supported_watch_type.dart';
import 'package:pler_to_pler_app/features/user/connect_device/presentation/controllers/device_pairing_controller.dart';

class SelectWatchView extends StatelessWidget {
  const SelectWatchView({super.key, required this.controller});

  final DevicePairingController controller;

  @override
  Widget build(BuildContext context) => WatchPage(
    title: 'Choose Your Watch',
    onBack: controller.cancelPairing,
    child: Column(
      children: [
        watchHint(
          'Only one watch can be active at a time. Switching watches replaces your current connection.',
        ),
        Obx(
          () => controller.pairingError.value.isEmpty
              ? const SizedBox.shrink()
              : Semantics(
                  liveRegion: true,
                  child: watchRow(
                    Icons.error_outline,
                    'Could not pair',
                    controller.pairingError.value,
                  ),
                ),
        ),
        const WearableTools(),
        for (final watch in SupportedWatchType.all)
          _choice(watch, !watch.usesHealthKit || Platform.isIOS),
      ],
    ),
  );
  Widget _choice(SupportedWatchType watch, bool enabled) => watchRow(
    watch.usesHealthKit ? Icons.apple : Icons.bluetooth_rounded,
    watch.displayName,
    enabled ? watch.description : 'Available on iPhone only',
    enabled: enabled,
    tap: () => controller.selectWatchType(watch),
  );
}
