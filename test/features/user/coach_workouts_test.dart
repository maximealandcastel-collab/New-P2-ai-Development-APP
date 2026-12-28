import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/features/user/trainer/presentation/screens/user_trainer_screen.dart';
import 'package:pler_to_pler_app/features/user/workout/data/models/workout_model.dart';

void main() {
  test('only shows unique sessions for the subscribed coach', () {
    final workouts = [
      WorkoutModel(id: '1', trainerId: 'a'),
      WorkoutModel(id: '1', trainerId: 'a'),
      WorkoutModel(id: '2', trainerId: 'b'),
      WorkoutModel(id: '3'),
      WorkoutModel(trainerId: 'a'),
    ];
    expect(coachWorkouts(workouts, 'a').single.id, '1');
    expect(coachWorkouts(workouts, ''), isEmpty);
  });
}
