import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:http/http.dart' as http;
import 'package:pler_to_pler_app/core/constants/app_constants.dart';
import 'package:pler_to_pler_app/core/services/cache_service.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_models.dart';
import 'package:pler_to_pler_app/services/api_urls.dart';
import 'package:pler_to_pler_app/features/contents/core/content_media_resolver.dart';
import 'package:pler_to_pler_app/features/contents/presentation/arguments/video_player_args.dart';

class MarketplaceException implements Exception {
  final String message;
  final int? statusCode;
  final bool networkFailure;
  const MarketplaceException(this.message, {this.statusCode, this.networkFailure = false});
  bool get isConflict => statusCode == 409;
  bool get missingMapRoute => statusCode == 404 &&
      message == 'Route Not Found for /api/v1/trainer-marketplace/map';
  String get mapHint {
    if (networkFailure) return 'Map offline. Check your connection and try again.';
    return switch (statusCode) {
      401 => 'Sign in again to refresh the trainer map.',
      403 => 'Map access is unavailable for this account.',
      404 => 'Map service unavailable. Switch to List to browse trainers.',
      429 => 'Too many map requests. Wait a moment and try again.',
      408 || 504 => 'Map timed out. Try again or switch to List.',
      _ => 'Map refresh unavailable. Switch to List to browse trainers.',
    };
  }
  @override
  String toString() => message;
}

/// Client for `/trainer-marketplace`. Uses the existing bearer token stored
/// by the app and the existing ApiUrls base. Never fabricates records: any
/// non-success response is surfaced as a [MarketplaceException].
class MarketplaceService {
  MarketplaceService({http.Client? client, String? baseUrl, Future<String?> Function()? tokenReader, this.timeout = const Duration(seconds: 20)})
      : _client = client ?? http.Client(),
        _base = baseUrl ?? ApiUrls.baseUrl,
        _tokenReader = tokenReader;

  static final instance = MarketplaceService();

  final http.Client _client;
  final String _base;
  final Future<String?> Function()? _tokenReader;
  final Duration timeout;

  Future<Map<String, String>> _headers() async {
    final token = _tokenReader != null
        ? await _tokenReader()
        : CacheService().get<String>(AppConstants.accessToken);
    if (token == null || token.isEmpty) {
      throw const MarketplaceException('Please sign in again to continue.', statusCode: 401);
    }
    return {
      'Authorization': 'Bearer $token',
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
  }

  Future<dynamic> _send(String method, String path,
      {Map<String, String>? query, Object? body, String module = 'trainer-marketplace'}) async {
    final uri = Uri.parse('$_base/$module$path').replace(
        queryParameters: query == null || query.isEmpty ? null : query);
    final headers = await _headers();
    final http.Response res;
    try {
      res = switch (method) {
        'GET' => await _client.get(uri, headers: headers).timeout(timeout),
        'POST' => await _client.post(uri, headers: headers, body: jsonEncode(body ?? {})).timeout(timeout),
        'PUT' => await _client.put(uri, headers: headers, body: jsonEncode(body ?? {})).timeout(timeout),
        'PATCH' => await _client.patch(uri, headers: headers, body: jsonEncode(body ?? {})).timeout(timeout),
        _ => throw ArgumentError(method),
      };
    } on TimeoutException {
      throw MarketplaceException(
          'The server took too long to respond. Your request may still have gone through: '
          '${method == 'POST' && path == '/bookings' ? 'check My sessions before trying again. Retrying from this review screen uses the same booking request key.' : 'refresh this screen before retrying.'}',
          statusCode: 408);
    } catch (e) {
      if (e is ArgumentError) rethrow;
      throw const MarketplaceException('Network unavailable. Check your connection and try again.', networkFailure: true);
    }
    return decodeEnvelope(res.statusCode, res.body);
  }

  /// Exposed for tests.
  static dynamic decodeEnvelope(int status, String raw) {
    Map<String, dynamic> body;
    try {
      body = Map<String, dynamic>.from(jsonDecode(raw) as Map);
    } catch (_) {
      throw MarketplaceException('The booking service returned an invalid response ($status).',
          statusCode: status);
    }
    if (status < 200 || status >= 300 || body['success'] != true) {
      throw MarketplaceException(
          body['message']?.toString() ?? 'Request failed ($status).',
          statusCode: status);
    }
    return body['data'];
  }

  Future<WorkoutVideoMatches> workoutVideos({
    String? trainerId,
    required List<({String name, String muscleGroup})> exercises,
  }) async {
    final names = <String>{};
    final rows = <Map<String, String>>[];
    for (final e in exercises) {
      final name = e.name.trim();
      final group = e.muscleGroup.trim();
      if (name.isEmpty || name.length > 120 || !names.add(name)) continue;
      rows.add({
        'name': name,
        'muscleGroup': group.isEmpty || group.length > 60 ? 'unspecified' : group,
      });
      if (rows.length == 64) break;
    }
    if (rows.isEmpty) return WorkoutVideoMatches(trainerId ?? '', const []);
    final data = await _send('POST', '/workout-videos', module: 'hyperhuman',
      body: {
        if (trainerId != null) 'trainerId': trainerId,
        'exercises': rows,
      },
    );
    return WorkoutVideoMatches.parse(data, trainerId, rows.map((r) => r['name']!).toSet());
  }

  /// Fallback to the existing published feed, which applies server-side
  /// visibility rules. Never expose unpublished or another coach's private content.
  Future<TrainerVideoPage> publishedVideoPage(String trainerId, {required bool full, int offset = 0}) async {
    final data = await _send('GET', '/feed', module: 'content', query: {
      'page': '${offset ~/ 50 + 1}', 'limit': '50',
      if (full) 'type': 'full-workouts',
    });
    if (data is! Map) throw const FormatException('Invalid content feed');
    final result = <TrainerVideo>[];
    final seen = <String>{};
    for (final source in ['trainer', 'community']) {
      final rows = data[source];
      if (rows is! List) continue;
      for (final row in rows.whereType<Map>()) {
        final owner = row['trainerId'];
        final ownerId = owner is Map ? (owner['_id'] ?? owner['id'])?.toString() : owner?.toString();
        if (source == 'trainer' && ownerId != trainerId) continue;
        final id = row['_id']?.toString() ?? '';
        final title = row['title']?.toString().trim() ?? '';
        final raw = row['durationSeconds'];
        final seconds = raw is num && raw.isFinite && raw > 0 ? raw.round() : null;
        if (full ? (seconds != null && seconds < 900) : (seconds == null || seconds >= 900)) continue;
        final legacy = VideoPlayerArgs.httpsUrl(ContentMediaResolver.resolveUrl(row['videoUrl']?.toString()));
        final mux = row['muxPlaybackId']?.toString() ?? '';
        final primary = row['processingStatus'] == 'ready' && RegExp(r'^[a-zA-Z0-9_-]+$').hasMatch(mux)
            ? 'https://stream.mux.com/$mux.m3u8' : legacy;
        if (primary == null || !TrainerVideo.validId(id) || title.isEmpty || !seen.add(id)) continue;
        final cat = row['categoryId'];
        final category = cat is Map ? (cat['category'] ?? cat['name'])?.toString() : null;
        result.add(TrainerVideo('catalog_$id', title, category: category,
          durationSeconds: seconds, directUrl: primary,
          fallbackUrl: legacy != primary ? legacy : null, platformVideo: source == 'community'));
      }
    }
    return TrainerVideoPage(result, data['hasMore'] == true ? offset + 50 : null);
  }

  Future<TrainerVideoPage> sharedWorkouts(String trainerId, {int offset = 0}) async {
    final data = await _send('GET', '/shared-workouts', module: 'hyperhuman',
      query: {'trainerId': trainerId, 'offset': '$offset', 'limit': '20'});
    return TrainerVideoPage.fromJson(data, offset);
  }

  Future<List<WorkoutSegment>> sharedPlayback(String trainerId, String id) async {
    if (!TrainerVideo.validId(id)) throw const MarketplaceException('Invalid workout.');
    final data = await _send('GET', '/shared-workouts/$id/play',
      module: 'hyperhuman', query: {'trainerId': trainerId});
    return WorkoutSegment.parse(data, id);
  }

  Future<TrainerVideoPage> trainerVideos(String trainerId, {int offset = 0}) async {
    final data = await _send('GET', '/trainer-library', module: 'hyperhuman',
        query: {'trainerId': trainerId, 'offset': '$offset', 'limit': '20'});
    return TrainerVideoPage.fromJson(data, offset);
  }

  Future<String> trainerPlayback(String trainerId, String assetId) async {
    if (!TrainerVideo.validId(assetId)) {
      throw const MarketplaceException('Invalid video.');
    }
    final data = await _send('GET', '/trainer-library/$assetId/play',
        module: 'hyperhuman', query: {'trainerId': trainerId});
    final url = data is Map ? data['videoUrl'] : null;
    final uri = url is String ? Uri.tryParse(url) : null;
    if (uri == null || uri.scheme != 'https' || uri.host.isEmpty ||
        uri.userInfo.isNotEmpty) {
      throw const MarketplaceException('This video is unavailable.');
    }
    return url as String;
  }

  Future<CatalogPage> catalog({
    int page = 1,
    int limit = 24,
    String q = '',
    String? mode,
    double? lat,
    double? lng,
    double? radiusKm,
  }) async =>
      CatalogPage.fromJson(await _send('GET', '/catalog', query: {
        'page': '$page',
        'limit': '$limit',
        if (q.trim().isNotEmpty) 'q': q.trim(),
        if (mode != null) 'mode': mode,
        if (lat != null && lng != null) 'lat': lat.toStringAsFixed(5),
        if (lat != null && lng != null) 'lng': lng.toStringAsFixed(5),
        if (radiusKm != null && lat != null) 'radiusKm': radiusKm.toStringAsFixed(0),
      }));

  Future<({double lat, double lng, String label})> locate(String address, {bool forVenue = false}) async {
    final result = await _send('POST', '/geocode', body: {
      'address': address.trim(),
      if (forVenue) 'purpose': 'venue',
    });
    final lat = result['latitude'], lng = result['longitude'];
    if (lat is! num || lng is! num || !lat.isFinite || !lng.isFinite || lat.abs() > 90 || lng.abs() > 180) {
      throw const MarketplaceException('No matching location. Check the address.');
    }
    return (lat: lat.toDouble(), lng: lng.toDouble(), label: result['label'].toString());
  }

  Future<List<Map<String, dynamic>>> mapPins(List<double> bounds, String q, String? mode) async {
    final query = {
      'west': '${bounds[0]}', 'south': '${bounds[1]}',
      'east': '${bounds[2]}', 'north': '${bounds[3]}',
      if (q.trim().isNotEmpty) 'q': q.trim(),
      if (mode != null) 'mode': mode,
    };
    // Only retry a transient viewport read. Never replay a booking or payment.
    dynamic data;
    try {
      data = await _send('GET', '/map', query: query);
    } on MarketplaceException catch (error) {
      if (!error.networkFailure && !const {408, 502, 503, 504}.contains(error.statusCode)) {
        rethrow;
      }
      await Future<void>.delayed(const Duration(milliseconds: 350));
      data = await _send('GET', '/map', query: query);
    }
    if (data is! Map || data['pins'] is! List) {
      throw const MarketplaceException('Map data unavailable. Switch to List to browse trainers.');
    }
    return [
      for (final pin in (data['pins'] as List).whereType<Map>())
        if (pin['id'] is String && (pin['id'] as String).trim().isNotEmpty &&
            pin['lat'] is num && (pin['lat'] as num).abs() <= 90 &&
            pin['lng'] is num && (pin['lng'] as num).abs() <= 180)
          <String, dynamic>{
            'id': pin['id'], 'lat': pin['lat'], 'lng': pin['lng'],
            'name': pin['name'] ?? '', 'venue': pin['venue'] ?? '',
            'price': pin['priceCents'] is int ? formatCents(pin['priceCents']) : '',
          }
    ];
  }

  Future<MarketplaceTrainer> trainer(String id) async =>
      MarketplaceTrainer.fromJson(await _send('GET', '/trainers/${Uri.encodeComponent(id)}'));

  Future<OwnOffering> myOffering() async => OwnOffering.fromJson(await _send('GET', '/me/offering'));

  Future<OwnOffering> saveMyOffering(Offering o) async =>
      OwnOffering.fromJson(await _send('PUT', '/me/offering', body: o.toWriteJson()));

  Future<BookingQuote> quote(BookingRequest r) async =>
      BookingQuote.fromJson(await _send('POST', '/quotes', body: r.toJson()));

  Future<MarketplaceBooking> book(BookingRequest r, String idempotencyKey) async =>
      MarketplaceBooking.fromJson(await _send('POST', '/bookings',
          body: {...r.toJson(), 'idempotencyKey': idempotencyKey}));

  Future<BookingList> bookings() async => BookingList.fromJson(await _send('GET', '/bookings'));

  Future<MarketplaceBooking> booking(String id) async =>
      MarketplaceBooking.fromJson(await _send('GET', '/bookings/${Uri.encodeComponent(id)}'));

  Future<MarketplaceBooking> setStatus(String id, String status) async =>
      MarketplaceBooking.fromJson(await _send('PATCH',
          '/bookings/${Uri.encodeComponent(id)}/status', body: {'status': status}));

  Future<MarketplaceBooking> reschedule(String id, String slotId) async =>
      MarketplaceBooking.fromJson(await _send('POST',
          '/bookings/${Uri.encodeComponent(id)}/reschedule', body: {'slotId': slotId}));

  /// Customer-only: grant or revoke sharing fitness context for a booking.
  Future<MarketplaceBooking> setConsent(String id, bool share) async =>
      MarketplaceBooking.fromJson(await _send('PATCH',
          '/bookings/${Uri.encodeComponent(id)}/consent', body: {'shareFitnessContext': share}));

  Future<BookingReceipt> receipt(String id) async =>
      BookingReceipt.fromJson(await _send('GET', '/bookings/${Uri.encodeComponent(id)}/receipt'));

  Future<BookingThread> messages(String id) async =>
      BookingThread.fromJson(await _send('GET', '/bookings/${Uri.encodeComponent(id)}/messages'));

  Future<BookingMessage> sendMessage(String id, String text) async {
    final t = text.trim();
    if (t.isEmpty || t.length > 2000) {
      throw const MarketplaceException('Messages must be 1 to 2000 characters.');
    }
    return BookingMessage.fromJson(await _send('POST',
        '/bookings/${Uri.encodeComponent(id)}/messages', body: {'text': t}));
  }

  static String newIdempotencyKey() {
    final r = Random.secure();
    return List.generate(16, (_) => r.nextInt(256).toRadixString(16).padLeft(2, '0')).join();
  }
}
