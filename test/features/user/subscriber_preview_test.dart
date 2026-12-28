import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/features/user/trainer/presentation/screens/user_trainer_screen.dart';

void main() {
  test('subscriber preview uses a local three-day sample even across New Year', () {
    final week = previewWeek(DateTime(2027, 1, 1), 0);
    expect(week.length, 3);
    expect(week.where((row) => row.status == 'completed').length, 1);
    expect(week.every((row) => row.trainerId == null && row.userId == null), isTrue);
    expect(week.every((row) => row.aiPlan!.mainWork!.length == 3), isTrue);
    expect(DateTime.parse(week.first.date!).weekday, DateTime.monday);
    expect(week[1].focusArea!.first, 'Lower body strength');
    expect(previewWeek(DateTime(2027, 1, 1), 1)[1].focusArea!.first, 'Core & stability');
  });
}
