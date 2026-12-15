// Pure Dart assertion runner (no Flutter SDK): dart run tool/marketplace_models_check.dart
import '../lib/features/marketplace/data/marketplace_gate.dart';
import '../lib/features/marketplace/data/marketplace_models.dart';

var _n = 0;
void check(bool ok, String what) {
  _n++;
  if (!ok) throw StateError('FAILED: $what');
}

void main() {
  check(formatCents(6499) == r'$64.99', 'cents');
  check(formatCents(123456) == r'$1,234.56', 'thousands');
  final now = DateTime.utc(2030, 1, 1);
  check(appEntitlementDecision(profileLoaded: false) == GateDecision.unknown, 'unknown');
  check(appEntitlementDecision(profileLoaded: true, subscriptionTier: 'free') == GateDecision.paywall, 'free');
  check(appEntitlementDecision(profileLoaded: true) == GateDecision.paywall, 'no tier');
  check(appEntitlementDecision(profileLoaded: true, subscriptionTier: 'monthly', subscriptionEndDate: '2029-12-01T00:00:00Z', now: now) == GateDecision.paywall, 'expired');
  check(appEntitlementDecision(profileLoaded: true, subscriptionTier: 'annual', subscriptionEndDate: '2030-06-01T00:00:00Z', now: now) == GateDecision.allow, 'active');
  final paid = BookingQuote.fromJson({'canBook': true, 'blockers': [], 'totalCents': 6000});
  check(!paid.requestableWith(const MarketplaceCapabilities()), 'paid blocked');
  check(BookingQuote.fromJson({'canBook': true, 'blockers': [], 'totalCents': 0}).requestableWith(const MarketplaceCapabilities()), 'free ok');
  final o = Offering.fromJson({'trainerId': 't', 'homeVisitsApproved': true, 'slots': [
    {'id': 'a', 'startsAt': '2099-01-01T10:00:00Z', 'endsAt': '2099-01-01T11:00:00Z', 'mode': 'gym', 'available': true},
    {'id': 'b', 'startsAt': '2099-01-02T10:00:00Z', 'endsAt': '2099-01-02T11:00:00Z', 'mode': 'gym', 'available': false},
    {'id': 'c', 'startsAt': '2001-01-02T10:00:00Z', 'endsAt': '2001-01-02T11:00:00Z', 'mode': 'gym', 'available': true},
  ]}).toWriteJson();
  check(!o.containsKey('homeVisitsApproved') && !o.containsKey('videoReady'), 'no approvals written');
  check((o['slots'] as List).length == 1, 'reserved/past omitted');
  final ws = (o['slots'] as List).first as Map;
  check(ws.keys.toSet().difference({'id', 'startsAt', 'endsAt', 'mode'}).isEmpty, 'strict slot keys');
  check(o.keys.toSet().difference({'enabled', 'venuePublished', 'serviceZip', 'venueName', 'venueAddress', 'latitude', 'longitude', 'timezone', 'serviceRadiusKm', 'services', 'slots'}).isEmpty, 'offering write keys');
  check(o['venuePublished'] == false && o['serviceZip'] == '', 'publication is opt-in');
  check(!o.containsKey('areaLatitude') && !o.containsKey('areaLongitude'), 'no private service center supplied');
  final b = MarketplaceBooking.fromJson({'status': 'confirmed', 'mode': 'virtual', 'isTrainer': true});
  check(!b.allowedTransitions.contains('en_route'), 'virtual no en_route');
  check(MarketplaceBooking.fromJson({'status': 'pending'}).allowedTransitions.join() == 'cancelled', 'customer cancel');
  check(MarketplaceTrainer.fromJson({'id': 'x', 'name': 'N'}).fromPriceCents == null, 'no invented price');
  check(MarketplaceSlot.fromJson({'startsAt': '2030-01-01T10:00:00+02:00'}).startsAt.isUtc, 'utc');
  print('marketplace checks passed: $_n');
}
