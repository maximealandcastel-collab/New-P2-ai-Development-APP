import 'wearable_tools.dart';
import '../widgets/watch_surface.dart';
import '../../domain/constants/supported_watch_type.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/enums/loading_state.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/features/user/connect_device/presentation/controllers/device_pairing_controller.dart';

class ManageDevicesScreen extends StatelessWidget {
  const ManageDevicesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final c = DevicePairingController.to;
    return WatchPage(
      title: 'My Watches',
      refresh: c.fetchPairedDevices,
      child: Column(children: [const WearableTools(), Obx(() {
        final state = c.loadingState;
        if (state == LoadingState.initial || state == LoadingState.loading)
          return watchBar();
        if (state != LoadingState.loaded)
          return Column(
            children: [
              watchRow(
                Icons.cloud_off_outlined,
                'Watches unavailable',
                state == LoadingState.offline
                    ? 'Check your internet connection.'
                    : 'Could not load your watches.',
              ),
              watchAction('Try again', c.fetchPairedDevices),
            ],
          );
        return Column(
          children: [
            watchHint(
              c.isEmpty
                  ? 'Connect a watch to sync your activity.'
                  : 'Select a watch to view activity and sync details.',
            ),
            for (final d in c.pairedDevices)
              watchRow(
                Icons.watch_outlined,
                d.name,
                [
                  if (c.connectingDeviceId.value == d.id)
                    'Connecting…'
                  else if (d.isConnected)
                    'Selected'
                  else
                    'Inactive',
                  if (d.serialNumber.isNotEmpty) d.serialNumber,
                ].join(' · '),
                tap: () =>
                    Get.toNamed(AppRoute.deviceDetailsScreen, arguments: d),
                trailing: PopupMenuButton<String>(
                  tooltip: 'Watch actions',
                  onSelected: (v) {
                    if (v == 'sync') c.syncDeviceMetrics(d);
                    if (v == 'remove') c.unpairDevice(d);
                  },
                  itemBuilder: (_) => [
                    if (d.deviceType == SupportedWatchType.appleWatchS3.apiValue)
                      const PopupMenuItem(value: 'sync', child: Text('Sync now')),
                    PopupMenuItem(value: 'remove', child: Text('Unpair watch')),
                  ],
                ),
              ),
            watchRow(
              Icons.add_rounded,
              c.isEmpty ? 'Connect a Watch' : 'Add a Watch',
              'Apple Health or Bluetooth',
              tap: () => Get.toNamed(AppRoute.addDeviceScreen),
            ),
          ],
        );
      })]),
    );
  }
}
