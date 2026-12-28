import 'dart:io';

import 'package:health/health.dart';
import 'package:pler_to_pler_app/services/health_sync_service.dart';
import 'package:pler_to_pler_app/features/user/connect_device/data/models/device_metrics_payload.dart';
import 'package:pler_to_pler_app/features/user/connect_device/domain/constants/supported_watch_type.dart';

class AppleWatchService {
  AppleWatchService() : _health = Health();

  final Health _health;

  // Never upload this phone's readings to a different account on Home.
  String? _linkedId;
  void rememberSync(String deviceId) => _linkedId = deviceId;
  bool canRefresh(String deviceId) => isAvailable && deviceId == _linkedId;

  static const _types = [
    HealthDataType.STEPS,
    HealthDataType.HEART_RATE,
  ];

  static const _permissions = [
    HealthDataAccess.READ,
    HealthDataAccess.READ,
  ];

  bool get isAvailable => Platform.isIOS;

  Future<void> _configure() async {
    if (!Platform.isIOS) return;
    await _health.configure();
  }

  Future<bool> requestAuthorization() async {
    if (!Platform.isIOS) return false;

    await _configure();
    return await _health.requestAuthorization(
      _types,
      permissions: _permissions,
    );
  }

  Future<DeviceMetricsPayload> fetchTodayMetrics() async {
    if (!isAvailable) throw Exception('Apple Health requires an iPhone.');
    await _configure();
    final today = await readToday(_health);
    final steps = today.steps;
    if (steps == null) {
      throw Exception('No steps available today. Check Steps access in Apple Health and sync your watch.');
    }
    return DeviceMetricsPayload(
      steps: steps,
      heartRate: today.bpm != null && today.bpm! >= 20 && today.bpm! <= 300 ? today.bpm : null,
      deviceType: SupportedWatchType.appleWatchS3.apiValue,
      syncedAt: DateTime.now().toUtc(),
    );
  }

  String getDeviceSerial() => 'apple_watch_healthkit';
}

