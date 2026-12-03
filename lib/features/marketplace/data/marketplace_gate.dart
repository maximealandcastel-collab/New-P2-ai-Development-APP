/// Pure client-side hint for the app-entitlement gate on marketplace booking.
/// The server remains authoritative (it re-checks the current entitlement);
/// this only routes clearly unentitled members to the existing paywall first.
/// It deliberately does not look at `subscribedTrainer` (a human-trainer
/// subscription is a different product) and grants no role-based bypass.
library;

enum GateDecision { allow, paywall, unknown }

GateDecision appEntitlementDecision({
  required bool profileLoaded,
  String? subscriptionTier,
  String? subscriptionEndDate,
  DateTime? now,
}) {
  if (!profileLoaded) return GateDecision.unknown;
  final tier = (subscriptionTier ?? '').trim().toLowerCase();
  if (tier.isEmpty || tier == 'free' || tier == 'none') return GateDecision.paywall;
  final end = DateTime.tryParse(subscriptionEndDate ?? '');
  if (end != null && !end.toUtc().isAfter((now ?? DateTime.now()).toUtc())) {
    return GateDecision.paywall;
  }
  return GateDecision.allow;
}
