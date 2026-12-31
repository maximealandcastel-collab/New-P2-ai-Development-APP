import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_models.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_service.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/marketplace_ui.dart';

Map<String, dynamic> _booking(Map<String, dynamic> o) => {
      'id': 'b1', 'trainerId': 't1', 'trainerUserId': 'u2', 'customerId': 'u1',
      'customerName': 'Rina Okafor', 'trainerName': 'Dev Patel', 'tenantId': 'g1',
      'slotId': 's1', 'mode': 'gym', 'venueCategory': 'my_facility', 'venueName': 'Studio 9',
      'venueAddress': '12 Main St', 'startsAt': '2030-01-02T15:00:00Z', 'endsAt': '2030-01-02T16:00:00Z',
      'durationMinutes': 60, 'priceCents': 0, 'feeCents': 0, 'totalCents': 0, 'currency': 'USD',
      'status': 'pending', 'paymentStatus': 'not_required', 'shareFitnessContext': false,
      'isTrainer': false, 'createdAt': '2029-12-30T10:00:00Z', 'updatedAt': '2029-12-30T10:00:00Z',
      ...o,
    };

void main() {
  test('participants retain records after cancellation and refund', () {
    for (final status in ['paid', 'refund_pending', 'refunded', 'not_required', 'failed', '']) {
      final record = MarketplaceBooking.fromJson(_booking({
        'status': 'cancelled', 'paymentStatus': status,
      }));
      expect(record.canViewReceipt, status != 'failed' && status.isNotEmpty, reason: status);
    }
  });
  test('receipts distinguish refund pending, verified full refund and free sessions', () {
    final receipt = <String,dynamic>{'bookingId':'demo','priceCents':5900,'feeCents':0,
      'totalCents':5900,'currency':'USD','environment':'sandbox','paymentStatus':'refund_pending',
      'createdAt':'2026-12-20T12:00:00Z'};
    final pending = BookingReceipt.fromJson(receipt);
    expect(pending.netCents,5900);
    expect(pending.sandbox,isTrue);
    expect(paymentStatusLabel(pending.paymentStatus),'Refund pending');
    final partial = BookingReceipt.fromJson({...receipt,'refundedCents':100,'netCents':5800});
    expect(partial.netCents,5800);
    for (final amount in [-1,5900,6000]) {
      expect(() => BookingReceipt.fromJson({...receipt,'refundedCents':amount}),throwsFormatException);
    }
    final refunded = {...receipt,'paymentStatus':'refunded','refundedCents':5900,'netCents':0};
    expect(BookingReceipt.fromJson(refunded).netCents,0);
    expect(BookingReceipt.fromJson({...receipt,'paymentStatus':'not_required','priceCents':0,'totalCents':0}).totalCents,0);
    for (final invalid in [{'netCents':1},{'refundedCents':100},{'totalCents':null},{'paymentStatus':'paid'}]) {
      expect(() => BookingReceipt.fromJson({...refunded,...invalid}),throwsFormatException);
    }
  });
  test('formatCents', () {
    expect(formatCents(6499), r'$64.99');
    expect(formatCents(123456), r'$1,234.56');
    expect(formatCents(0), r'$0.00');
  });

  test('catalog parses without inventing coordinates or ratings', () {
    final page = CatalogPage.fromJson({
      'trainers': [
        {'id': 't1', 'name': 'Dev Patel', 'certifications': ['NASM'], 'isVerified': true, 'offering': null},
        {
          'id': 't2', 'name': 'Ana Ruiz', 'isVerified': false,
          'offering': {
            'trainerId': 't2', 'enabled': true, 'venuePublished': true,
            'venueName': 'Gym', 'venueAddress': 'Public address', 'latitude': 40.93, 'longitude': -73.89,
            'services': [
              {'mode': 'gym', 'durationMinutes': 60, 'priceCents': 4750, 'currency': 'USD'},
              {'mode': 'virtual', 'durationMinutes': 30, 'priceCents': 2125, 'currency': 'USD'},
            ],
            'slots': [],
          },
        },
      ],
      'page': 1, 'hasMore': false,
      'capabilities': {'paidCheckout': false, 'videoSessions': false, 'liveTracking': false},
    });
    expect(page.trainers.first.offering, isNull);
    expect(page.trainers.first.fromPriceCents, isNull);
    expect(page.trainers[1].fromPriceCents, 2125);
    expect(page.capabilities.paidCheckout, isFalse);
    final html = buildLeafletHtml(page.trainers, brandHex: '#ff6a00');
    expect(html.contains('t2'), isTrue);
    expect(html.contains('"t1"'), isFalse);
    expect(html.contains('OpenStreetMap'), isTrue);
    expect(html.contains('viewport'), isTrue);
    final gym = page.trainers[1].offering!;
    expect(gym.publicPin, isTrue);
    expect(gym.copyWith(venuePublished: false).publicPin, isFalse);
    expect(gym.copyWith(enabled: false).publicPin, isFalse);
    expect(gym.copyWith(services: [gym.services.last]).publicPin, isFalse);
    expect(gym.copyWith(latitude: 91).publicPin, isFalse);
  });

  test('paid quotes are never requestable without paid checkout', () {
    final q = BookingQuote.fromJson({'canBook': true, 'blockers': [], 'totalCents': 6000, 'startsAt': '2030-01-01T00:00:00Z'});
    expect(q.requestableWith(const MarketplaceCapabilities()), isFalse);
    final free = BookingQuote.fromJson({'canBook': true, 'blockers': [], 'totalCents': 0});
    expect(free.requestableWith(const MarketplaceCapabilities()), isTrue);
    final blocked = BookingQuote.fromJson({'canBook': false, 'blockers': ['x'], 'totalCents': 0});
    expect(blocked.requestableWith(const MarketplaceCapabilities()), isFalse);
  });

  test('status transitions mirror server rules', () {
    expect(MarketplaceBooking.fromJson(_booking({})).allowedTransitions, ['cancelled']);
    expect(MarketplaceBooking.fromJson(_booking({'status': 'completed'})).allowedTransitions, isEmpty);
    final tr = MarketplaceBooking.fromJson(_booking({'isTrainer': true, 'status': 'confirmed', 'mode': 'virtual'}));
    expect(tr.allowedTransitions.contains('en_route'), isFalse);
    expect(MarketplaceBooking.fromJson(_booking({'isTrainer': true})).allowedTransitions, ['confirmed', 'rejected']);
  });

  test('offering write omits server-controlled approvals and reserved/past slots', () {
    final o = Offering.fromJson({
      'trainerId': 't1', 'homeVisitsApproved': true, 'videoReady': true,
      'slots': [
        {'id': 'a', 'startsAt': '2099-01-01T10:00:00Z', 'endsAt': '2099-01-01T11:00:00Z', 'mode': 'gym', 'available': true},
        {'id': 'b', 'startsAt': '2099-01-02T10:00:00Z', 'endsAt': '2099-01-02T11:00:00Z', 'mode': 'gym', 'available': false},
        {'id': 'c', 'startsAt': '2001-01-02T10:00:00Z', 'endsAt': '2001-01-02T11:00:00Z', 'mode': 'gym', 'available': true},
      ],
    });
    final w = o.toWriteJson();
    expect(w.containsKey('homeVisitsApproved'), isFalse);
    expect(w.containsKey('videoReady'), isFalse);
    expect((w['slots'] as List).map((s) => s['id']), ['a']);
    expect(((w['slots'] as List).first as Map).keys.toSet(), {'id', 'startsAt', 'endsAt', 'mode'});
  });

  test('timeout surfaces a retry-safe error', () async {
    final svc = MarketplaceService(
      baseUrl: 'https://api.test/api/v1',
      tokenReader: () async => 'tok',
      timeout: const Duration(milliseconds: 20),
      client: MockClient((r) => Future.delayed(const Duration(milliseconds: 200), () => http.Response('{}', 200))),
    );
    await expectLater(svc.bookings(), throwsA(isA<MarketplaceException>().having((e) => e.statusCode, 'code', 408)));
  });

  test('service sends bearer token and surfaces server errors', () async {
    late http.Request seen;
    final svc = MarketplaceService(
      baseUrl: 'https://api.test/api/v1',
      tokenReader: () async => 'tok',
      client: MockClient((r) async {
        seen = r;
        if (r.url.path.endsWith('/bookings')) {
          return http.Response(jsonEncode({'success': false, 'message': 'Slot already booked'}), 409);
        }
        return http.Response(jsonEncode({'success': true, 'data': _booking({'shareFitnessContext': true})}), 200);
      }),
    );
    final b = await svc.setConsent('b1', true);
    expect(seen.headers['Authorization'], 'Bearer tok');
    expect(seen.url.path, '/api/v1/trainer-marketplace/bookings/b1/consent');
    expect(b.shareFitnessContext, isTrue);
    await expectLater(
      svc.book(const BookingRequest(trainerId: 't', slotId: 's', venueCategory: 'virtual'), 'k'),
      throwsA(isA<MarketplaceException>().having((e) => e.isConflict, 'conflict', isTrue)),
    );
    expect(jsonDecode(seen.body)['idempotencyKey'], 'k');
  });
  test('map preserves dateline bounds and drops unusable pins', () async {
    final svc = MarketplaceService(
      baseUrl: 'https://api.test/api/v1',
      tokenReader: () async => 'tok',
      client: MockClient((r) async {
        expect(r.url.path, '/api/v1/trainer-marketplace/map');
        expect(r.url.queryParameters, {
          'west': '170.0', 'east': '-170.0', 'south': '-10.0',
          'north': '10.0', 'q': 'Club', 'mode': 'gym',
        });
        return http.Response(jsonEncode({
          'success': true,
          'data': {
            'pins': [
              {'id': 'ok', 'lat': 0, 'lng': 180, 'serviceZip': '12345'},
              {'id': ' ', 'lat': 0, 'lng': 180},
              {'id': 'bad', 'lat': 91, 'lng': 180},
              {'id': 'bad', 'lat': 0, 'lng': -181},
            ],
          },
        }), 200);
      }),
    );
    final pins = await svc.mapPins([170, -10, -170, 10], ' Club ', 'gym');
    expect(pins.single['id'], 'ok');
    expect(pins.single.containsKey('serviceZip'), isFalse);
  });

  test('invalid geocoder coordinates never become a map center', () async {
    final svc = MarketplaceService(
      baseUrl: 'https://api.test/api/v1',
      tokenReader: () async => 'tok',
      client: MockClient((r) async {
        expect(r.method, 'POST');
        expect(r.url.path, '/api/v1/trainer-marketplace/geocode');
        expect(jsonDecode(r.body), {'address': 'Studio'});
        return http.Response(
          '{"success":true,"data":{"latitude":-91,"longitude":0}}', 200,
        );
      }),
    );
    await expectLater(svc.locate(' Studio '), throwsA(isA<MarketplaceException>()));
  });
}
