import 'package:pler_to_pler_app/widgets/coach_portrait.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/features/user/trainer/presentation/screens/user_trainer_screen.dart';
import 'package:pler_to_pler_app/features/user/workout/data/models/workout_model.dart';

void main() {
  test('trainer portraits use directory priority and never match by name', () {
    final record = {'_id': 'a', 'name': 'Alex', 'profileImage': 'https://example.org/a.jpg',
      'userId': {'profilePicture': 'https://example.org/b.jpg'}};
    expect(trainerPortraits('a', record), ['https://example.org/a.jpg', 'https://example.org/b.jpg']);
    expect(trainerPortraits('b', record), isEmpty);
    expect(trainerPortraits('a', {...record, 'profileImage': 'http://unsafe.example'}),
        ['https://example.org/b.jpg']);
    expect(trainerPortraits('a', {'_id': 'a', 'userId': '123'}), isEmpty);
  });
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
