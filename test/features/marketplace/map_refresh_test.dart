import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_service.dart';

void main() {
  test('only the deployed missing map route triggers the list fallback', () {
    const message = 'Route Not Found for /api/v1/trainer-marketplace/map';
    expect(() => MarketplaceService.decodeEnvelope(404,
      '{"status":"fail","statusCode":404,"message":"$message"}'),
      throwsA(isA<MarketplaceException>().having((e) => e.missingMapRoute,'missing route',true)));
    expect(const MarketplaceException('Trainer not found',statusCode:404).missingMapRoute,isFalse);
    expect(const MarketplaceException(message,statusCode:401).missingMapRoute,isFalse);
  });
  test('map errors provide distinct recovery instructions without server text', () {
    final hints = [401, 403, 404, 429, 504, 500].map((status) =>
        MarketplaceException('private detail', statusCode: status).mapHint).toSet();
    expect(hints.length, 6);
    expect(hints.join(), isNot(contains('private detail')));
    expect(hints.first, contains('Sign in'));
  });
  for (final status in [0, 503, 504, 401, 403, 404, 429, 200]) {
    test('viewport response $status', () async {
      final calls = <Uri>[];
      final service = MarketplaceService(
        baseUrl: 'https://example.invalid',
        tokenReader: () async => 'synthetic',
        client: MockClient((request) async {
          calls.add(request.url);
          if (calls.length == 1) {
            if (status == 0) throw http.ClientException('offline');
            return http.Response('{"success":true,"data":{}}', status);
          }
          return http.Response('{"success":true,"data":{"pins":[{"id":"t","lat":1,"lng":2}]}}', 200);
        }),
      );
      final pins = service.mapPins([-10, -10, 10, 10], ' gym ', 'gym');
      if ([0, 503, 504].contains(status)) {
        expect((await pins).single['id'], 't');
        expect(calls.length, 2);
        expect(calls.first, calls.last);
        expect(calls.last.queryParameters['q'], 'gym');
      } else {
        await expectLater(pins, throwsA(isA<MarketplaceException>()));
        expect(calls.length, 1);
      }
    });
  }
}
