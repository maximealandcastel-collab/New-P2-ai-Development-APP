import '../widgets/watch_surface.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/features/user/connect_device/presentation/controllers/device_pairing_controller.dart';
import 'package:pler_to_pler_app/features/user/connect_device/presentation/widgets/select_watch_view.dart';

class AddDeviceScreen extends StatefulWidget {
  const AddDeviceScreen({super.key});

  @override
  State<AddDeviceScreen> createState() => _AddDeviceScreenState();
}

class _AddDeviceScreenState extends State<AddDeviceScreen> {
  final DevicePairingController _controller = DevicePairingController.to;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _controller.preparePairingUi();
    });
  }

  @override
  void dispose() {
    _controller.leaveScan();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Obx(() {
    final c = _controller;
    final step = c.pairingStep.value;
    if (step == PairingStep.selectingWatch || step == PairingStep.idle)
      return SelectWatchView(controller: c);
    final saving = step == PairingStep.saving;
    final busy = saving || step == PairingStep.connecting;
    final watch = c.selectedWatchType.value;
    final name = watch?.displayName ?? 'Watch';
    final error = c.pairingError.value;
    return PopScope(canPop: !busy, child: WatchPage(
      key: ValueKey(step),
      title: busy
          ? (saving ? 'Saving Watch' : 'Connecting Watch')
          : 'Find Your Watch',
      onBack: busy ? () {} : c.cancelPairing,
      child: Column(
        children: [
          if (busy) ...[
            watchHint(
              saving
                  ? 'Saving your connection.'
                  : watch?.usesHealthKit == true
                  ? 'Follow the Apple Health prompts on your iPhone.'
                  : 'Keep your watch near your phone.',
            ),
            watchRow(
              watch?.usesHealthKit == true
                  ? Icons.apple
                  : Icons.bluetooth_rounded,
              name,
              saving ? 'Saving…' : 'Connecting…',
              trailing: watchSpinner(),
            ),
            watchBar(c.pairingProgress.value),
          ] else if (error.isNotEmpty) ...[
            Semantics(
              liveRegion: true,
              child: watchRow(
                Icons.bluetooth_disabled,
                'Scan unavailable',
                error,
              ),
            ),
            watchAction('Try again', c.retryScanning),
          ] else ...[
            watchHint(
              'Keep your watch close to your phone. Select it below when it appears.',
            ),
            if (c.discoveredDevices.isEmpty) ...[
              watchRow(
                Icons.bluetooth_searching,
                name,
                'Searching nearby…',
                trailing: watchSpinner(),
              ),
              watchBar(),
            ],
            for (final device in c.discoveredDevices)
              watchRow(
                Icons.bluetooth_rounded,
                device.name,
                device.macAddress ?? 'Pair over Bluetooth',
                tap: () => c.selectAndConnectDevice(device),
              ),
          ],
        ],
      ),
    ));
  });
}
