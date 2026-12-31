/// Typed models for `/api/v1/trainer-marketplace`.
/// See docs/releases/trainer-marketplace-api.md. All slot times are UTC and
/// all money values are integer cents (USD). Nothing here fabricates ratings,
/// reviews, positions or session counts.
library;

Map<String, dynamic> _map(dynamic v) =>
    v is Map ? Map<String, dynamic>.from(v) : <String, dynamic>{};
List<dynamic> _list(dynamic v) => v is List ? v : const [];
String _s(dynamic v) => v?.toString() ?? '';
int _i(dynamic v) => v is num ? v.toInt() : int.tryParse(_s(v)) ?? 0;
double? _d(dynamic v) => v is num ? v.toDouble() : double.tryParse(_s(v));
bool _b(dynamic v) => v == true;
DateTime _t(dynamic v) =>
    (DateTime.tryParse(_s(v)) ?? DateTime.fromMillisecondsSinceEpoch(0, isUtc: true)).toUtc();

T? firstOrNull<T>(Iterable<T>? items, bool Function(T) test) {
  for (final e in items ?? <T>[]) {
    if (test(e)) return e;
  }
  return null;
}

enum TrainingMode { gym, home, virtual }

TrainingMode? modeFrom(String v) {
  for (final m in TrainingMode.values) {
    if (m.name == v) return m;
  }
  return null;
}

String modeLabel(String mode) => switch (mode) {
      'gym' => 'In-gym',
      'home' => 'Home visit',
      'virtual' => 'Virtual',
      _ => mode,
    };

String venueCategoryLabel(String c) => switch (c) {
      'partner_gym' => 'Partner gym',
      'my_facility' => "Trainer's facility",
      'client_location' => 'Client location',
      'virtual' => 'Virtual',
      _ => c,
    };

String formatCents(int cents, [String currency = 'USD']) {
  final neg = cents < 0;
  final abs = cents.abs();
  final whole = (abs ~/ 100).toString().replaceAllMapped(
      RegExp(r'\B(?=(\d{3})+(?!\d))'), (_) => ',');
  final frac = (abs % 100).toString().padLeft(2, '0');
  final sym = currency == 'USD' ? r'$' : '$currency ';
  return '${neg ? '-' : ''}$sym$whole.$frac';
}

class MarketplaceCapabilities {
  final bool paidCheckout, videoSessions, liveTracking;
  const MarketplaceCapabilities({
    this.paidCheckout = false,
    this.videoSessions = false,
    this.liveTracking = false,
  });
  factory MarketplaceCapabilities.fromJson(dynamic j) {
    final m = _map(j);
    return MarketplaceCapabilities(
      paidCheckout: _b(m['paidCheckout']),
      videoSessions: _b(m['videoSessions']),
      liveTracking: _b(m['liveTracking']),
    );
  }
}

class OfferedService {
  final String mode;
  final int durationMinutes, priceCents;
  final String currency;
  const OfferedService({
    required this.mode,
    required this.durationMinutes,
    required this.priceCents,
    this.currency = 'USD',
  });
  factory OfferedService.fromJson(dynamic j) {
    final m = _map(j);
    return OfferedService(
      mode: _s(m['mode']),
      durationMinutes: _i(m['durationMinutes']),
      priceCents: _i(m['priceCents']),
      currency: _s(m['currency']).isEmpty ? 'USD' : _s(m['currency']),
    );
  }
  Map<String, dynamic> toJson() => {
        'mode': mode,
        'durationMinutes': durationMinutes,
        'priceCents': priceCents,
        'currency': currency,
      };
}


class MarketplaceSlot {
  final String? id;
  final DateTime startsAt, endsAt;
  final String mode;
  final bool available;
  const MarketplaceSlot({
    this.id,
    required this.startsAt,
    required this.endsAt,
    required this.mode,
    this.available = true,
  });
  factory MarketplaceSlot.fromJson(dynamic j) {
    final m = _map(j);
    return MarketplaceSlot(
      id: _s(m['id']).isEmpty ? null : _s(m['id']),
      startsAt: _t(m['startsAt']),
      endsAt: _t(m['endsAt']),
      mode: _s(m['mode']),
      available: _b(m['available']),
    );
  }
  Map<String, dynamic> toJson() => {
        if (id != null) 'id': id,
        'startsAt': startsAt.toUtc().toIso8601String(),
        'endsAt': endsAt.toUtc().toIso8601String(),
        'mode': mode,
        'available': available,
      };

  /// Writable shape for PUT /me/offering (server slot schema is strict:
  /// id?/startsAt/endsAt/mode only; availability is server-owned).
  Map<String, dynamic> toWriteJson() => {
        if (id != null) 'id': id,
        'startsAt': startsAt.toUtc().toIso8601String(),
        'endsAt': endsAt.toUtc().toIso8601String(),
        'mode': mode,
      };
}

class Offering {
  final bool venuePublished;
  final String serviceZip;
  bool get publicPin => enabled && venuePublished && modes.contains('gym') &&
      venueName.trim().isNotEmpty && venueAddress.trim().isNotEmpty &&
      hasCoordinates && latitude!.abs() <= 90 && longitude!.abs() <= 180;
  final String trainerId;
  final String? tenantId;
  final bool enabled;
  final String venueName, venueAddress, timezone;
  final double? latitude, longitude;
  final double serviceRadiusKm;
  final bool homeVisitsApproved, videoReady;
  final List<OfferedService> services;
  final List<MarketplaceSlot> slots;

  const Offering({
    required this.trainerId,
    this.tenantId,
    this.enabled = false,
    this.venuePublished = false,
    this.serviceZip = '',
    this.venueName = '',
    this.venueAddress = '',
    this.timezone = 'UTC',
    this.latitude,
    this.longitude,
    this.serviceRadiusKm = 0,
    this.homeVisitsApproved = false,
    this.videoReady = false,
    this.services = const [],
    this.slots = const [],
  });

  bool get hasCoordinates => latitude != null && longitude != null;
  List<String> get modes => services.map((s) => s.mode).toSet().toList();

  factory Offering.fromJson(dynamic j) {
    final m = _map(j);
    return Offering(
      trainerId: _s(m['trainerId']),
      tenantId: m['tenantId'] == null ? null : _s(m['tenantId']),
      enabled: _b(m['enabled']),
      venuePublished: _b(m['venuePublished']),
      serviceZip: _s(m['serviceZip']),
      venueName: _s(m['venueName']),
      venueAddress: _s(m['venueAddress']),
      timezone: _s(m['timezone']).isEmpty ? 'UTC' : _s(m['timezone']),
      latitude: _d(m['latitude']),
      longitude: _d(m['longitude']),
      serviceRadiusKm: _d(m['serviceRadiusKm']) ?? 0,
      homeVisitsApproved: _b(m['homeVisitsApproved']),
      videoReady: _b(m['videoReady']),
      services: _list(m['services']).map(OfferedService.fromJson).toList(),
      slots: _list(m['slots']).map(MarketplaceSlot.fromJson).toList(),
    );
  }

  /// Only caller-writable fields. Home approval and video readiness are
  /// server-controlled and intentionally never sent.
  Map<String, dynamic> toWriteJson() => {
        'enabled': enabled,
        'venuePublished': venuePublished,
        'serviceZip': serviceZip,
        'venueName': venueName,
        'venueAddress': venueAddress,
        'latitude': latitude,
        'longitude': longitude,
        'timezone': timezone,
        'serviceRadiusKm': serviceRadiusKm,
        'services': services.map((s) => s.toJson()).toList(),
        // Reserved and past slots are server-owned; never resend them.
        'slots': slots
            .where((s) => s.available && s.startsAt.isAfter(DateTime.now().toUtc()))
            .map((s) => s.toWriteJson())
            .toList(),
      };

  Offering copyWith({
    bool? enabled,
    bool? venuePublished,
    String? serviceZip,
    String? venueName,
    String? venueAddress,
    String? timezone,
    double? latitude,
    double? longitude,
    bool clearCoordinates = false,
    double? serviceRadiusKm,
    List<OfferedService>? services,
    List<MarketplaceSlot>? slots,
  }) =>
      Offering(
        trainerId: trainerId,
        tenantId: tenantId,
        enabled: enabled ?? this.enabled,
        venuePublished: venuePublished ?? this.venuePublished,
        serviceZip: serviceZip ?? this.serviceZip,
        venueName: venueName ?? this.venueName,
        venueAddress: venueAddress ?? this.venueAddress,
        timezone: timezone ?? this.timezone,
        latitude: clearCoordinates ? null : latitude ?? this.latitude,
        longitude: clearCoordinates ? null : longitude ?? this.longitude,
        serviceRadiusKm: serviceRadiusKm ?? this.serviceRadiusKm,
        homeVisitsApproved: homeVisitsApproved,
        videoReady: videoReady,
        services: services ?? this.services,
        slots: slots ?? this.slots,
      );
}

class MarketplaceTrainer {
  final double? rating;
  final int? reviewCount;
  final String id, userId, name, bio, specialty, profileImage;
  final List<String> certifications;
  final bool isVerified;
  final double? distanceKm;
  final Offering? offering;

  const MarketplaceTrainer({
    this.rating,
    this.reviewCount,
    required this.id,
    this.userId = '',
    required this.name,
    this.bio = '',
    this.specialty = '',
    this.profileImage = '',
    this.certifications = const [],
    this.isVerified = false,
    this.distanceKm,
    this.offering,
  });

  factory MarketplaceTrainer.fromJson(dynamic j) {
    final m = _map(j);
    return MarketplaceTrainer(
      rating: _d(m['averageRating'] ?? m['rating']),
      reviewCount: _i(m['reviewCount']),
      id: _s(m['id']),
      userId: _s(m['userId']),
      name: _s(m['name']),
      bio: _s(m['bio']),
      specialty: _s(m['specialty']),
      profileImage: _s(m['profileImage']),
      certifications: _list(m['certifications']).map(_s).toList(),
      isVerified: _b(m['isVerified']),
      distanceKm: _d(m['distanceKm']),
      offering: m['offering'] == null ? null : Offering.fromJson(m['offering']),
    );
  }

  int? get fromPriceCents {
    final s = offering?.services ?? const [];
    if (s.isEmpty) return null;
    return s.map((e) => e.priceCents).reduce((a, b) => a < b ? a : b);
  }
}

class CatalogPage {
  final List<MarketplaceTrainer> trainers;
  final int page;
  final bool hasMore;
  final MarketplaceCapabilities capabilities;
  final Map<String, dynamic> tenant;
  const CatalogPage({
    required this.trainers,
    required this.page,
    required this.hasMore,
    required this.capabilities,
    this.tenant = const {},
  });
  factory CatalogPage.fromJson(dynamic j) {
    final m = _map(j);
    return CatalogPage(
      trainers: _list(m['trainers']).map(MarketplaceTrainer.fromJson).toList(),
      page: _i(m['page']),
      hasMore: _b(m['hasMore']),
      capabilities: MarketplaceCapabilities.fromJson(m['capabilities']),
      tenant: _map(m['tenant']),
    );
  }
}

class BookingQuote {
  final String trainerId, trainerName, slotId, mode, venueCategory;
  final String venueName, venueAddress, currency;
  final DateTime startsAt, endsAt;
  final int durationMinutes, priceCents, feeCents, totalCents;
  final bool canBook;
  final List<String> blockers;
  const BookingQuote({
    required this.trainerId,
    required this.trainerName,
    required this.slotId,
    required this.mode,
    required this.venueCategory,
    required this.venueName,
    required this.venueAddress,
    required this.currency,
    required this.startsAt,
    required this.endsAt,
    required this.durationMinutes,
    required this.priceCents,
    required this.feeCents,
    required this.totalCents,
    required this.canBook,
    required this.blockers,
  });
  factory BookingQuote.fromJson(dynamic j) {
    final m = _map(j);
    return BookingQuote(
      trainerId: _s(m['trainerId']),
      trainerName: _s(m['trainerName']),
      slotId: _s(m['slotId']),
      mode: _s(m['mode']),
      venueCategory: _s(m['venueCategory']),
      venueName: _s(m['venueName']),
      venueAddress: _s(m['venueAddress']),
      currency: _s(m['currency']).isEmpty ? 'USD' : _s(m['currency']),
      startsAt: _t(m['startsAt']),
      endsAt: _t(m['endsAt']),
      durationMinutes: _i(m['durationMinutes']),
      priceCents: _i(m['priceCents']),
      feeCents: _i(m['feeCents']),
      totalCents: _i(m['totalCents']),
      canBook: _b(m['canBook']),
      blockers: _list(m['blockers']).map(_s).toList(),
    );
  }

  /// A booking can only be created for a zero-total quote until real paid
  /// checkout is configured server-side.
  bool requestableWith(MarketplaceCapabilities caps) =>
      canBook && blockers.isEmpty && (totalCents == 0 || caps.paidCheckout);
}

class BookingRequest {
  final String trainerId, slotId, venueCategory;
  final String? address;
  final bool shareFitnessContext;
  const BookingRequest({
    required this.trainerId,
    required this.slotId,
    required this.venueCategory,
    this.address,
    this.shareFitnessContext = false,
  });
  Map<String, dynamic> toJson() => {
        'trainerId': trainerId,
        'slotId': slotId,
        'venueCategory': venueCategory,
        if (address != null && address!.trim().isNotEmpty) 'address': address!.trim(),
        'shareFitnessContext': shareFitnessContext,
      };
}

const bookingStatuses = [
  'pending', 'confirmed', 'en_route', 'in_progress', 'completed', 'cancelled', 'rejected'
];

String statusLabel(String s) => switch (s) {
      'pending' => 'Pending trainer',
      'confirmed' => 'Confirmed',
      'en_route' => 'Trainer on the way',
      'in_progress' => 'In session',
      'completed' => 'Completed',
      'cancelled' => 'Cancelled',
      'rejected' => 'Declined',
      _ => s,
    };

String paymentStatusLabel(String s) => switch (s) {
      'not_required' => 'No payment required',
      'paid' => 'Paid',
      'refund_pending' => 'Refund pending',
      'refunded' => 'Refunded',
      'unpaid' => 'Unpaid',
      'pending' => 'Payment pending',
      _ => s.isEmpty ? 'Unknown' : s,
    };

class MarketplaceBooking {
  final String id, trainerId, trainerUserId, customerId, customerName, trainerName;
  final String? tenantId;
  final String slotId, mode, venueCategory, venueName, venueAddress;
  final DateTime startsAt, endsAt, createdAt, updatedAt;
  final int durationMinutes, priceCents, feeCents, totalCents;
  final String currency, status, paymentStatus;
  final bool shareFitnessContext, isTrainer;

  const MarketplaceBooking({
    required this.id,
    required this.trainerId,
    required this.trainerUserId,
    required this.customerId,
    required this.customerName,
    required this.trainerName,
    this.tenantId,
    required this.slotId,
    required this.mode,
    required this.venueCategory,
    required this.venueName,
    required this.venueAddress,
    required this.startsAt,
    required this.endsAt,
    required this.createdAt,
    required this.updatedAt,
    required this.durationMinutes,
    required this.priceCents,
    required this.feeCents,
    required this.totalCents,
    required this.currency,
    required this.status,
    required this.paymentStatus,
    required this.shareFitnessContext,
    required this.isTrainer,
  });

  factory MarketplaceBooking.fromJson(dynamic j) {
    final m = _map(j);
    return MarketplaceBooking(
      id: _s(m['id']),
      trainerId: _s(m['trainerId']),
      trainerUserId: _s(m['trainerUserId']),
      customerId: _s(m['customerId']),
      customerName: _s(m['customerName']),
      trainerName: _s(m['trainerName']),
      tenantId: m['tenantId'] == null ? null : _s(m['tenantId']),
      slotId: _s(m['slotId']),
      mode: _s(m['mode']),
      venueCategory: _s(m['venueCategory']),
      venueName: _s(m['venueName']),
      venueAddress: _s(m['venueAddress']),
      startsAt: _t(m['startsAt']),
      endsAt: _t(m['endsAt']),
      createdAt: _t(m['createdAt']),
      updatedAt: _t(m['updatedAt']),
      durationMinutes: _i(m['durationMinutes']),
      priceCents: _i(m['priceCents']),
      feeCents: _i(m['feeCents']),
      totalCents: _i(m['totalCents']),
      currency: _s(m['currency']).isEmpty ? 'USD' : _s(m['currency']),
      status: _s(m['status']),
      paymentStatus: _s(m['paymentStatus']),
      shareFitnessContext: _b(m['shareFitnessContext']),
      isTrainer: _b(m['isTrainer']),
    );
  }

  bool get isActive => const ['pending', 'confirmed', 'en_route', 'in_progress'].contains(status);

  /// Status transitions the caller may request, mirroring the server rules.
  List<String> get allowedTransitions {
    if (isTrainer) {
      return switch (status) {
        'pending' => ['confirmed', 'rejected'],
        'confirmed' => [if (mode != 'virtual') 'en_route', 'in_progress', 'cancelled'],
        'en_route' => ['in_progress', 'cancelled'],
        'in_progress' => ['completed'],
        _ => <String>[],
      };
    }
    return const ['pending', 'confirmed', 'en_route'].contains(status)
        ? ['cancelled']
        : <String>[];
  }

  bool get canViewReceipt =>
      const {'paid', 'refund_pending', 'refunded', 'not_required'}.contains(paymentStatus);
  bool get canReschedule => !isTrainer && (status == 'pending' || status == 'confirmed');
}

class BookingList {
  final List<MarketplaceBooking> bookings;
  final String? trainerId;
  const BookingList({required this.bookings, this.trainerId});
  factory BookingList.fromJson(dynamic j) {
    final m = _map(j);
    return BookingList(
      bookings: _list(m['bookings']).map(MarketplaceBooking.fromJson).toList(),
      trainerId: m['trainerId'] == null ? null : _s(m['trainerId']),
    );
  }
}

class BookingReceipt {
  final int refundedCents;
  final bool sandbox;
  int get netCents => totalCents - refundedCents;
  final String bookingId, paymentStatus, currency;
  final int priceCents, feeCents, totalCents;
  final DateTime createdAt;
  const BookingReceipt({
    this.refundedCents = 0,
    this.sandbox = false,
    required this.bookingId,
    required this.paymentStatus,
    required this.currency,
    required this.priceCents,
    required this.feeCents,
    required this.totalCents,
    required this.createdAt,
  });
  factory BookingReceipt.fromJson(dynamic j) {
    final m = _map(j);
    final total = m['totalCents'];
    final price = m['priceCents'];
    final fee = m['feeCents'];
    final refund = m['refundedCents'] ?? 0;
    final status = m['paymentStatus'];
    if (total is! int || fee is! int || price is! int || refund is! int ||
        price < 0 || fee < 0 || price + fee != total || m['currency'] != 'USD' ||
        !const {'not_required', 'paid', 'refund_pending', 'refunded'}.contains(status) ||
        (status == 'not_required') != (total == 0) ||
        refund < 0 || refund > total ||
        (status == 'refund_pending' ? refund >= total : refund != (status == 'refunded' ? total : 0)) ||
        (m.containsKey('netCents') && m['netCents'] != total - refund)) {
      throw const FormatException('Booking receipt totals could not be verified.');
    }
    return BookingReceipt(
      refundedCents: refund,
      sandbox: m['environment'] == 'sandbox',
      bookingId: _s(m['bookingId']),
      paymentStatus: _s(m['paymentStatus']),
      currency: _s(m['currency']).isEmpty ? 'USD' : _s(m['currency']),
      priceCents: _i(m['priceCents']),
      feeCents: _i(m['feeCents']),
      totalCents: _i(m['totalCents']),
      createdAt: _t(m['createdAt']),
    );
  }
}

class BookingMessage {
  final String id, senderId, text;
  final DateTime createdAt;
  const BookingMessage({
    required this.id,
    required this.senderId,
    required this.text,
    required this.createdAt,
  });
  factory BookingMessage.fromJson(dynamic j) {
    final m = _map(j);
    return BookingMessage(
      id: _s(m['id']),
      senderId: _s(m['senderId']),
      text: _s(m['text']),
      createdAt: _t(m['createdAt']),
    );
  }
}

class BookingThread {
  final List<BookingMessage> messages;
  final String currentUserId;
  const BookingThread({required this.messages, required this.currentUserId});
  factory BookingThread.fromJson(dynamic j) {
    final m = _map(j);
    return BookingThread(
      messages: _list(m['messages']).map(BookingMessage.fromJson).toList(),
      currentUserId: _s(m['currentUserId']),
    );
  }
}

class OwnOffering {
  final String? trainerId;
  final Offering? offering;
  const OwnOffering({this.trainerId, this.offering});
  factory OwnOffering.fromJson(dynamic j) {
    final m = _map(j);
    return OwnOffering(
      trainerId: m['trainerId'] == null ? null : _s(m['trainerId']),
      offering: m['offering'] == null ? null : Offering.fromJson(m['offering']),
    );
  }
}

class TrainerVideo {
  final String id;
  final String title;
  final String? category;
  final int? durationSeconds;
  final String? directUrl;
  final String? fallbackUrl;
  final bool platformVideo;
  const TrainerVideo(this.id, this.title, {this.category, this.durationSeconds, this.directUrl, this.fallbackUrl, this.platformVideo = false});

  static bool validId(String id) => RegExp(r'^[a-zA-Z0-9_-]+$').hasMatch(id);
}

class TrainerVideoPage {
  final List<TrainerVideo> items;
  final int? nextOffset;
  const TrainerVideoPage(this.items, this.nextOffset);

  factory TrainerVideoPage.fromJson(dynamic data, int offset) {
    if (data is! Map || data['items'] is! List) {
      throw const FormatException('Invalid trainer library');
    }
    final items = <TrainerVideo>[];
    for (final row in data['items'] as List) {
      if (row is! Map) continue;
      final id = _s(row['id']);
      final title = _s(row['title']).trim();
      if (TrainerVideo.validId(id) && title.isNotEmpty) {
        final rawCategory = row['category'] ?? row['categoryName'];
        final category = rawCategory is Map ? _s(rawCategory['name'] ?? rawCategory['title']).trim() : _s(rawCategory).trim();
        final rawDuration = row['durationSeconds'];
        final duration = rawDuration is num && rawDuration.isFinite && rawDuration > 0 ? rawDuration.round() : null;
        items.add(TrainerVideo(id, title, category: category.isEmpty ? null : category, durationSeconds: duration));
      }
    }
    final next = data['nextOffset'];
    return TrainerVideoPage(items, next is int && next > offset ? next : null);
  }
}

class WorkoutSegment {
  const WorkoutSegment(this.title, this.url, this.seconds, this.loop, this.cues);
  final String title;
  final Uri? url;
  final int seconds;
  final bool loop;
  final List<({Uri url, double delay})> cues;

  static Uri _https(dynamic raw) {
    final uri = raw is String ? Uri.tryParse(raw) : null;
    if (uri == null || uri.scheme != 'https' || uri.host.isEmpty || uri.userInfo.isNotEmpty) {
      throw const FormatException('Invalid workout media');
    }
    return uri;
  }

  static List<WorkoutSegment> parse(dynamic data, String id) {
    if (data is! Map || data['id'] != id || data['type'] != 'full_workout' ||
        data['segments'] is! List) throw const FormatException('Invalid workout');
    final result = <WorkoutSegment>[];
    void add(Map row, String title) {
      final seconds = (row['durationSeconds'] as num?)?.round() ?? 0;
      final rest = row['type'] == 'rest';
      if (rest && seconds <= 0) return;
      result.add(WorkoutSegment(title, rest ? null : _https(row['videoUrl']),
        seconds, row['loop'] == true && seconds > 0, [
          for (final cue in _list(row['audio']).whereType<Map>())
            (url: _https(cue['url']), delay: (cue['delaySeconds'] as num?)?.toDouble() ?? 0),
        ]));
    }
    for (final row in data['segments'] as List) {
      if (row is! Map) throw const FormatException('Invalid segment');
      final preview = row['preview'];
      if (preview is Map) add(preview, 'Up next · ${row['title'] ?? 'Exercise'}');
      final label = row['type'] == 'rest' ? 'Rest' : _s(row['title'] ?? row['type']);
      add(row, row['reps'] == null ? label : '$label · ${row['reps']} reps');
    }
    if (!result.any((s) => s.url != null)) throw const FormatException('No workout video');
    return result;
  }
}

class WorkoutVideoMatch {
  const WorkoutVideoMatch(this.id, this.title, this.full, this.reason, this.exercise);
  final String id;
  final String title;
  final bool full;
  final String reason;
  final String? exercise;
}

class WorkoutVideoMatches {
  const WorkoutVideoMatches(this.trainerId, this.items);
  final String trainerId;
  final List<WorkoutVideoMatch> items;

  factory WorkoutVideoMatches.parse(dynamic data, String? requested, Set<String> names) {
    if (data is! Map || data['items'] is! List) {
      throw const FormatException('Invalid workout videos');
    }
    final trainer = _s(data['trainerId']);
    if (!TrainerVideo.validId(trainer) || (requested != null && trainer != requested)) {
      throw const FormatException('Unexpected trainer');
    }
    final items = <WorkoutVideoMatch>[];
    final seen = <String>{};
    for (final row in data['items'] as List) {
      if (row is! Map) continue;
      final id = _s(row['id']);
      final title = _s(row['title']).trim();
      final full = row['type'] == 'full_workout';
      final exercise = full ? null : _s(row['matchedExercise']).trim();
      if (!full && (row['type'] != 'exercise' || !names.contains(exercise))) continue;
      if (title.isEmpty || !TrainerVideo.validId(id) || !seen.add('$full:$id')) continue;
      items.add(WorkoutVideoMatch(id, title, full, _s(row['reason']), exercise));
    }
    return WorkoutVideoMatches(trainer, items);
  }
}
