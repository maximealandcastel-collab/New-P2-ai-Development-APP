import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/features/contents/core/workout_tutorial.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('every feed tutorial is bundled and playable by the guide', () async {
    for (final clip in WorkoutTutorial.values) {
      expect(WorkoutTutorial.playable(clip.url), clip.url);
      final data = await rootBundle.load(clip.asset);
      expect(data.lengthInBytes, greaterThan(0));
    }
    expect(WorkoutTutorial.playable('asset://unlisted.mp4'), isNull);
  });

  test('matches exact exercise variants and respects server videos', () {
    expect(WorkoutTutorial.forExercise(' Barbell_hip-thrusts ', null),
        WorkoutTutorial.hipThrust.url);
    expect(WorkoutTutorial.forExercise('Barbell Deadlift', null),
        WorkoutTutorial.deadlift.url);
    for (final name in ['Dumbbell Deadlift', 'Romanian Deadlift', 'Single Leg Hip Thrust']) {
      expect(WorkoutTutorial.forExercise(name, null), isNull);
    }
    const remote = 'https://example.com/coach.mp4';
    expect(WorkoutTutorial.forExercise('Hip thrust', remote), remote);
    expect(WorkoutTutorial.forExercise('V-ups', null), isNull);
    expect(WorkoutTutorial.relatedTo('V-ups'), WorkoutTutorial.advancedAbs);
  });
}
