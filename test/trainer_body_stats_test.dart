import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/features/profile/presentation/widgets/trainer_body_stats.dart';

void main() {
  test('Trainer measurements round trip through metric profile fields', () {
    final stats = TrainerBodyStats();
    for (var inches = 54; inches <= 84; inches++) {
      stats.setHeight(inches.toDouble());
      expect(stats.inches, inches);
    }
    for (var pounds = 90; pounds <= 400; pounds++) {
      stats.setWeight(pounds.toDouble());
      expect(stats.pounds, pounds);
    }
    stats.setHeight(72);
    stats.setWeight(190);
    for (final key in TrainerBodyStats.labels.keys) {
      stats.gender = key;
      expect(stats.toProfile(), {
        'gender': key,
        'height': 183,
        'weight': 86.18,
      });
    }
  });
  test('Opening the editor preserves existing metric values', () {
    final stats = TrainerBodyStats(
      gender: 'female',
      heightCm: 171,
      weightKg: 62.4,
    );
    expect(stats.toProfile(), {
      'gender': 'female',
      'height': 171,
      'weight': 62.4,
    });
    expect(stats.summary, 'Female · 5′ 7″ · 138 lbs');
  });
}
