import '../widgets/watch_surface.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:intl/intl.dart';
import 'package:pler_to_pler_app/core/enums/loading_state.dart';
import 'package:pler_to_pler_app/core/helpers/time_format.dart';
import 'package:pler_to_pler_app/core/services/connectivity_service.dart';
import 'package:pler_to_pler_app/features/user/connect_device/data/models/device_metrics_model.dart';
import 'package:pler_to_pler_app/features/user/connect_device/data/models/device_model.dart';
import 'package:pler_to_pler_app/features/user/connect_device/domain/constants/supported_watch_type.dart';
import 'package:pler_to_pler_app/features/user/connect_device/domain/services/apple_watch_service.dart';
import 'package:pler_to_pler_app/features/user/connect_device/domain/services/device_service.dart';
import 'package:pler_to_pler_app/features/user/connect_device/presentation/controllers/device_details_controller.dart';
import 'package:pler_to_pler_app/features/user/connect_device/presentation/controllers/device_pairing_controller.dart';

class DeviceDetailsScreen extends StatefulWidget {
  const DeviceDetailsScreen({super.key, required this.device});

  final DeviceModel device;

  @override
  State<DeviceDetailsScreen> createState() => _DeviceDetailsScreenState();
}

class _DeviceDetailsScreenState extends State<DeviceDetailsScreen> {
  late final String _controllerTag;

  @override
  void initState() {
    super.initState();
    _controllerTag = 'device_details_${widget.device.id}';

    if (!Get.isRegistered<DeviceDetailsController>(tag: _controllerTag)) {
      Get.put(
        DeviceDetailsController(
          deviceId: widget.device.id,
          initialDevice: widget.device,
          deviceService: Get.find<DeviceService>(),
          pairingController: DevicePairingController.to,
          appleWatchService: Get.find<AppleWatchService>(),
          connectivityService: Get.find<ConnectivityService>(),
        ),
        tag: _controllerTag,
      );
    }
  }

  @override
  void dispose() {
    if (Get.isRegistered<DeviceDetailsController>(tag: _controllerTag)) {
      Get.delete<DeviceDetailsController>(tag: _controllerTag);
    }
    super.dispose();
  }

  DeviceDetailsController get _controller =>
      Get.find<DeviceDetailsController>(tag: _controllerTag);

  @override
  Widget build(BuildContext context) {
    final c = _controller;
    return WatchPage(
      title: 'Watch Details',
      refresh: c.reloadDetails,
      child: Obx(() {
        final d = c.device;
        final type = SupportedWatchType.fromApiValue(d.deviceType);
        final metrics = c.metrics.value;
        final busy = c.isConnecting.value;
        final syncing = c.isSyncing.value;
        final state = c.loadingState.value;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            watchRow(
              c.isAppleWatch ? Icons.apple : Icons.watch_outlined,
              d.name,
              [
                if (type != null && type.displayName != d.name)
                  type.displayName,
                if (d.serialNumber.isNotEmpty) d.serialNumber,
                busy
                    ? 'Connecting…'
                    : d.isConnected
                    ? 'Selected'
                    : 'Inactive',
              ].join(' · '),
            ),
            if (c.isAppleWatch && !c.healthPermissionGranted.value) ...[
              watchHint(
                'Sync shares today’s steps and latest heart rate from Apple Health with your P2P account. Change access in Apple Health.',
              ),
              watchAction(
                'Allow Health access',
                c.requestHealthPermissions,
                busy: c.isCheckingPermissions.value,
              ),
            ],
            if (!d.isConnected)
              watchAction('Connect watch', c.connectDevice, busy: busy),
            watchAction(c.isAppleWatch ? 'Sync now' : 'Refresh saved data', c.syncMetrics, busy: syncing),
            if (state == LoadingState.initial || state == LoadingState.loading)
              watchBar()
            else if (state != LoadingState.loaded) ...[
              watchRow(
                Icons.cloud_off_outlined,
                'Activity unavailable',
                state == LoadingState.offline
                    ? 'Check your internet connection.'
                    : 'Could not load activity.',
              ),
              watchAction('Try again', c.reloadDetails),
            ] else if (metrics == null || metrics.isEmpty)
              watchRow(
                Icons.sync_rounded,
                'No activity yet',
                'Sync your watch to see today’s activity.',
              )
            else
              ..._activity(metrics),
            if (metrics != null && metrics.sessions.isNotEmpty) ...[
              watchHeading('Sessions'),
              for (final session in metrics.sessions)
                watchRow(
                  Icons.directions_run_rounded,
                  '${session.steps} steps',
                  [
                    if (session.deviceType != null) session.deviceType!,
                    if (session.heartRate != null)
                      '${session.heartRate!.round()} bpm',
                  ].join(' · '),
                ),
            ],
          ],
        );
      }),
    );
  }

  List<Widget> _activity(DeviceMetricsModel m) {
    final fmt = NumberFormat.decimalPattern();
    return [
      watchHeading('Last saved activity'),
      watchHint(
        m.syncedAt == null
            ? 'Not synced yet'
            : 'Last synced: ${TimeFormatHelper.formatDateTime(m.syncedAt!)}',
      ),
      watchRow(Icons.directions_walk_rounded, fmt.format(m.steps), 'Steps'),
      watchRow(
        Icons.favorite_outline,
        m.heartRate == null ? '—' : '${m.heartRate!.round()} bpm',
        'Heart rate',
      ),
      watchRow(
        Icons.route_outlined,
        '${_formatDistance(m.distanceMeters)} ${_distanceUnit(m.distanceMeters)}'
            .trim(),
        'Distance',
      ),
      watchRow(
        Icons.local_fire_department_outlined,
        (m.calories ?? 0) > 0 ? '${fmt.format(m.calories!)} kcal' : '—',
        'Calories',
      ),
      if ((m.activeMinutes ?? 0) > 0)
        watchRow(
          Icons.timer_outlined,
          '${m.activeMinutes} min',
          'Active minutes',
        ),
    ];
  }

  String _formatDistance(double? meters) {
    if (meters == null) return '--';
    if (meters >= 1000) {
      return (meters / 1000).toStringAsFixed(1);
    }
    return meters.round().toString();
  }

  String _distanceUnit(double? meters) {
    if (meters == null) return '';
    return meters >= 1000 ? 'km' : 'm';
  }
}
