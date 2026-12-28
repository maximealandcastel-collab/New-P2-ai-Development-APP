import 'package:health/health.dart';

typedef DailyReadings = ({int? steps, double? bpm, DateTime? measured});

// Read each type independently. HealthKit intentionally hides read denials.
Future<DailyReadings> readToday(Health health) async {
  final now = DateTime.now();
  final start = DateTime(now.year, now.month, now.day);
  int? steps;
  double? bpm;
  DateTime? measured;
  try {
    final count = await health.getTotalStepsInInterval(start, now);
    if (count != null && count > 0) steps = count;
  } catch (_) {
    // Steps may be unavailable even when heart rate is shared.
  }
  try {
    final data = await health.getHealthDataFromTypes(
      types: [HealthDataType.HEART_RATE],
      startTime: start,
      endTime: now,
    );
    for (final point in data) {
      final value = point.value;
      if (value is! NumericHealthValue) continue;
      final n = value.numericValue.toDouble();
      if (!n.isFinite || n <= 0 || point.dateFrom.isAfter(now)) continue;
      if (measured == null || point.dateFrom.isAfter(measured)) {
        measured = point.dateFrom;
        bpm = n;
      }
    }
  } catch (_) {
    // Never substitute zero for an unavailable heart rate.
  }
  return (steps: steps, bpm: bpm, measured: measured);
}
