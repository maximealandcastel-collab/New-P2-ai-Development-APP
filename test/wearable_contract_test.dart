import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/features/user/connect_device/data/models/device_metrics_model.dart';
import 'package:pler_to_pler_app/features/user/connect_device/domain/services/heart_rate.dart';
import 'package:pler_to_pler_app/features/user/connect_device/data/models/device_metrics_payload.dart';

void main() {
  test('reads short and little-endian wide measurements', () {
    expect(decodeHeartRate([0, 87]), 87);
    expect(decodeHeartRate([1, 4, 1]), 260);
    expect(decodeHeartRate([6, 76]), 76);
    expect(decodeHeartRate([16, 90, 200, 2]), 90);
  });

  test('absent contact, missing bytes and zero are not heart rates', () {
    for (final bytes in <List<int>>[[], [0], [1, 20], [4, 90], [0, 0]]) {
      expect(decodeHeartRate(bytes), isNull);
    }
  });

  test('empty metrics stay empty and local sync times become UTC', () {
    final model = DeviceMetricsModel.fromResponse(<String, dynamic>{});
    expect(model.isEmpty, isTrue);
    expect(model.calories, isNull);
    expect(model.activeMinutes, isNull);
    final local = DateTime(2026, 12, 27);
    final payload = DeviceMetricsPayload(
      steps: 12, deviceType: 'apple_watch_s3', syncedAt: local,
    );
    expect(payload.toJson()['syncedAt'], local.toUtc().toIso8601String());
  });

  test('steps-only upload omits unavailable measurements', () {
    final payload = DeviceMetricsPayload(
      steps: 123, deviceType: 'apple_watch_s3', syncedAt: DateTime.utc(2026, 12, 27),
    );
    expect(payload.toJson(), {
      'steps': 123, 'deviceType': 'apple_watch_s3', 'syncedAt': '2026-12-27T00:00:00.000Z',
    });
  });
}
