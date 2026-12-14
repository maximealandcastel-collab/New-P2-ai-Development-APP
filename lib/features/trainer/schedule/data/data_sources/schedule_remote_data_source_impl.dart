import 'package:get/get.dart';
import 'package:intl/intl.dart';
import 'package:pler_to_pler_app/core/services/api_service.dart';
import 'package:pler_to_pler_app/features/trainer/schedule/data/data_sources/schedule_remote_data_source.dart';
import 'package:pler_to_pler_app/features/trainer/schedule/data/models/schedule_summary_model.dart';
import 'package:pler_to_pler_app/features/trainer/schedule/data/models/session_model.dart';
import 'package:pler_to_pler_app/features/trainer/schedule/domain/entities/session_entity.dart';

/// Backend-connected implementation of [ScheduleRemoteDataSource].
/// Uses the live /api/v1/trainer-marketplace/bookings endpoints instead of mock data.
class ScheduleRemoteDataSourceImpl implements ScheduleRemoteDataSource {
  ScheduleRemoteDataSourceImpl({ApiService? apiService})
      : _apiService = apiService;

  final ApiService? _apiService;

  ApiService get _api => _apiService ?? Get.find<ApiService>();

  Future<List<Map<String, dynamic>>> _fetchRawBookings() async {
    final response = await _api.get('/api/v1/trainer-marketplace/bookings');
    final data = response.data?['data'];
    final list = data is Map ? data['bookings'] : null;
    if (list is! List) return const [];
    return list
        .whereType<Map>()
        .map((item) => Map<String, dynamic>.from(item))
        .toList();
  }

  SessionModel _bookingToSession(Map<String, dynamic> b) {
    final startsAt =
        DateTime.tryParse(b['startsAt']?.toString() ?? '')?.toLocal() ??
            DateTime.now();
    final mode = (b['mode']?.toString() ?? '').toLowerCase();
    final status = (b['status']?.toString() ?? '').toLowerCase();
    final timeStr = DateFormat('hh:mm a').format(startsAt);

    return SessionModel(
      id: (b['id'] ?? b['_id'] ?? '').toString(),
      date: startsAt,
      time: timeStr,
      clientName: (b['customerName'] ?? b['trainerName'] ?? 'Client').toString(),
      clientId: (b['customerId'] ?? '').toString(),
      type: mode == 'virtual'
          ? SessionType.virtualTherapy
          : SessionType.followUpChat,
      sessionNote: b['venueName']?.toString(),
      sessionId: (b['id'] ?? b['_id'] ?? '').toString(),
      isCompleted: status == 'completed',
      isCancelled: status == 'cancelled' || status == 'rejected',
      metadata: b,
    );
  }

  bool _isSameDay(DateTime a, DateTime b) =>
      a.year == b.year && a.month == b.month && a.day == b.day;

  @override
  Future<List<SessionModel>> getSessionsForDate(DateTime date) async {
    final raw = await _fetchRawBookings();
    return raw
        .map(_bookingToSession)
        .where((s) => _isSameDay(s.date, date))
        .toList();
  }

  @override
  Future<List<SessionModel>> getWeeklySessions() async {
    final raw = await _fetchRawBookings();
    final now = DateTime.now();
    final weekEnd = now.add(const Duration(days: 7));
    final sessions = raw.map(_bookingToSession).toList();
    final weekly = sessions
        .where((s) =>
            !s.isCancelled &&
            s.date.isAfter(now.subtract(const Duration(days: 1))) &&
            s.date.isBefore(weekEnd))
        .toList();
    return weekly.isNotEmpty ? weekly : sessions;
  }

  @override
  Future<ScheduleSummaryModel> getScheduleSummary(DateTime date) async {
    final raw = await _fetchRawBookings();
    final now = DateTime.now();
    int sessionToday = 0;
    int needAttention = 0;
    int upcomingSessions = 0;

    for (final b in raw) {
      final status = (b['status']?.toString() ?? '').toLowerCase();
      final startsAt =
          DateTime.tryParse(b['startsAt']?.toString() ?? '')?.toLocal();
      if (status == 'pending') needAttention++;
      if (startsAt != null &&
          status != 'cancelled' &&
          status != 'rejected') {
        if (_isSameDay(startsAt, date)) sessionToday++;
        if (startsAt.isAfter(now) && status != 'completed') upcomingSessions++;
      }
    }

    return ScheduleSummaryModel(
      sessionToday: sessionToday,
      needAttention: needAttention,
      totalSessions: raw.length,
      upcomingSessions: upcomingSessions,
    );
  }

  @override
  Future<SessionModel> getSessionById(String sessionId) async {
    final response =
        await _api.get('/api/v1/trainer-marketplace/bookings/$sessionId');
    final data = response.data?['data'];
    if (data is! Map) {
      throw Exception('Session not found');
    }
    return _bookingToSession(Map<String, dynamic>.from(data));
  }

  @override
  Future<void> cancelSession(String sessionId) async {
    await _api.patch(
      '/api/v1/trainer-marketplace/bookings/$sessionId/status',
      data: {'status': 'cancelled'},
    );
  }

  @override
  Future<void> rescheduleSession(
    String sessionId,
    DateTime newDate,
    String newTime,
  ) async {
    throw UnsupportedError(
      'Rescheduling requires selecting a published trainer slot from the booking detail screen.',
    );
  }

  @override
  Future<void> startCallSession(String sessionId) async {
    await _api.patch(
      '/api/v1/trainer-marketplace/bookings/$sessionId/status',
      data: {'status': 'in_progress'},
    );
  }

  @override
  Future<void> sendMessageToClient(String clientId, String message) async {
    await _api.post(
      '/api/v1/trainer-marketplace/bookings/$clientId/messages',
      data: {'text': message},
    );
  }
}
