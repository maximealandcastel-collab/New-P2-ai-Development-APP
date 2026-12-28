import 'dart:convert';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_models.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/shared_workout_player.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_service.dart';

void main() {
  test('renewing a signed link keeps the exercise, changing the sequence resets it', () {
    WorkoutSegment clip(String path) => WorkoutSegment(
        'Squat', Uri.parse('https://example.org/$path'), 30, true, const []);
    final initial = [clip('squat.mp4?token=old')];
    expect(sameWorkoutSequence(initial, [clip('squat.mp4?token=new')]), isTrue);
    expect(sameWorkoutSequence(initial, [clip('press.mp4')]), isFalse);
    expect(sameWorkoutSequence(initial, []), isFalse);
  });
  MarketplaceService service(MockClient client, {String? token = 'test'}) =>
      MarketplaceService(client: client, baseUrl: 'https://example.org/api/v1',
          tokenReader: () async => token);

  test('guide sends unique exercises and keeps full sessions separate', () async {
    final api = service(MockClient((req) async {
      expect(req.method, 'POST');
      expect(req.url.path, '/api/v1/hyperhuman/workout-videos');
      expect(req.headers['Authorization'], 'Bearer test');
      expect(jsonDecode(req.body), {
        'trainerId': 'coach',
        'exercises': [{'name': 'Goblet Squat', 'muscleGroup': 'legs'}],
      });
      const full = {'type': 'full_workout', 'id': 'day1', 'title': 'Lower body'};
      return http.Response(jsonEncode({'success': true, 'data': {
        'trainerId': 'coach',
        'items': [
          full, full,
          {'type': 'exercise', 'id': 'clip', 'title': 'Squat form',
            'matchedExercise': 'Goblet Squat'},
          {'type': 'exercise', 'id': 'other', 'title': 'Bench press',
            'matchedExercise': 'Bench press'},
          {'type': 'exercise', 'id': '../bad', 'title': 'Invalid',
            'matchedExercise': 'Goblet Squat'},
        ],
      }}), 200);
    }));
    const move = (name: 'Goblet Squat', muscleGroup: 'legs');
    final result = await api.workoutVideos(trainerId: 'coach', exercises: [move, move]);
    expect(result.items.map((m) => m.id), ['day1', 'clip']);
    expect(result.items.first.full, isTrue);
    expect(result.items.first.exercise, isNull);
    expect(result.items.last.exercise, 'Goblet Squat');
  });

  test('guide rejects a response for a different trainer', () {
    expect(() => WorkoutVideoMatches.parse(
      {'trainerId': 'other', 'items': []}, 'coach', {'Squat'}),
      throwsFormatException);
  });

  test('guide leaves default trainer selection to the authorized server', () async {
    final api = service(MockClient((req) async {
      expect((jsonDecode(req.body) as Map).containsKey('trainerId'), isFalse);
      return http.Response('{"success":false,"message":"Access denied"}', 403);
    }));
    await expectLater(api.workoutVideos(exercises: [(name: 'Row', muscleGroup: 'back')]),
        throwsA(isA<MarketplaceException>().having((e) => e.statusCode, 'status', 403)));
  });

  test('full workouts use scoped playlist requests and preserve rest order', () async {
    final api = service(MockClient((req) async {
      expect(req.url.queryParameters['trainerId'], 'coach');
      if (req.url.path.endsWith('/shared-workouts')) {
        return http.Response('{"success":true,"data":{"items":[{"id":"w","title":"Full"}]}}', 200);
      }
      expect(req.url.path, '/api/v1/hyperhuman/shared-workouts/w/play');
      return http.Response('{"success":true,"data":{"id":"w","type":"full_workout","segments":['
        '{"type":"exercise","title":"Squat","videoUrl":"https://example.org/v.mp4","durationSeconds":30,"loop":true},'
        '{"type":"rest","durationSeconds":15}]}}', 200);
    }));
    final page = await api.sharedWorkouts('coach');
    final steps = await api.sharedPlayback('coach', page.items.single.id);
    expect(steps.first.loop, isTrue);
    expect(steps.last.url, isNull);
    expect(steps.last.seconds, 15);
  });

  test('shared clips still request playback separately for each coach', () async {
    final requests = <String>[];
    final api = service(MockClient((req) async {
      final coach = req.url.queryParameters['trainerId']!;
      requests.add(coach);
      if (req.url.path.endsWith('/shared/play')) {
        return http.Response('{"success":true,"data":{"videoUrl":"https://example.org/$coach.mp4"}}', 200);
      }
      return http.Response('{"success":true,"data":{"items":[{"id":"shared","title":"Squat"}],"nextOffset":null}}', 200);
    }));
    for (final coach in ['one', 'two']) {
      final page = await api.trainerVideos(coach);
      final clip = page.items.single;
      expect(clip.id, 'shared');
      expect(await api.trainerPlayback(coach, clip.id), 'https://example.org/$coach.mp4');
    }
    expect(requests, ['one', 'one', 'two', 'two']);
  });

  test('library scopes pages and rejects unsafe IDs and repeated offsets', () async {
    final api = service(MockClient((req) async {
      expect(req.headers['Authorization'], 'Bearer test');
      expect(req.url.path, '/api/v1/hyperhuman/trainer-library');
      expect(req.url.queryParameters,
          {'trainerId': 'coach', 'offset': '20', 'limit': '20'});
      return http.Response('{"success":true,"data":{"items":['
          '{"id":"clip_1","title":"Squat"},{"id":"../x","title":"Invalid"}],'
          '"nextOffset":20}}', 200);
    }));
    final page = await api.trainerVideos('coach', offset: 20);
    expect(page.items.single.id, 'clip_1');
    expect(page.nextOffset, isNull);
  });

  test('each playback checks access again and propagates revocation', () async {
    var calls = 0;
    final api = service(MockClient((req) async {
      expect(req.url.path, '/api/v1/hyperhuman/trainer-library/clip_1/play');
      expect(req.url.queryParameters['trainerId'], 'coach');
      if (++calls > 1) return http.Response('{"success":false}', 403);
      return http.Response('{"success":true,"data":{"videoUrl":"https://example.org/a.mp4"}}', 200);
    }));
    expect(await api.trainerPlayback('coach', 'clip_1'), 'https://example.org/a.mp4');
    await expectLater(api.trainerPlayback('coach', 'clip_1'),
        throwsA(isA<MarketplaceException>().having((e) => e.statusCode, 'status', 403)));
    expect(calls, 2);
  });

  test('blocks missing credentials, unsafe paths and insecure playback', () async {
    var calls = 0;
    final client = MockClient((_) async {
      calls++;
      return http.Response('{"success":true,"data":{"videoUrl":"http://example.org/a.mp4"}}', 200);
    });
    final failure = throwsA(isA<MarketplaceException>());
    await expectLater(service(client, token: null).trainerVideos('coach'), failure);
    await expectLater(service(client).trainerPlayback('coach', '../x'), failure);
    expect(calls, 0);
    await expectLater(service(client).trainerPlayback('coach', 'clip'), failure);
    expect(calls, 1);
  });
}
