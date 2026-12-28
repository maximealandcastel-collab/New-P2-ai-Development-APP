import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_service.dart';

void main() {
  MarketplaceService service(MockClient client, {String? token = 'test'}) =>
      MarketplaceService(client: client, baseUrl: 'https://example.org/api/v1',
          tokenReader: () async => token);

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
