class LoginResultModel {
  final String token;
  final bool onboardingCompleted;
  final bool isSubscribed;
  // Only explicit status from this authenticated response can start setup.
  final String? pendingProfileRole;
  final TenantScope? tenantScope;

  LoginResultModel({
    required this.token,
    required this.onboardingCompleted,
    required this.isSubscribed,
    this.tenantScope,
    this.pendingProfileRole,
  });

  factory LoginResultModel.fromJson(Map<String, dynamic> json) {
    final user = json['user'];
    final role = user is Map ? user['role'] : json['role'];
    final memberDone =
        json['onboardingCompleted'] ??
        (user is Map ? user['onboardingCompleted'] : null);
    final trainerDone =
        json['isProfile'] ?? (user is Map ? user['isProfile'] : null);
    final completed = role == 'trainer'
        ? trainerDone ?? memberDone
        : memberDone ?? trainerDone;
    return LoginResultModel(
      pendingProfileRole:
          completed == false && (role == 'trainer' || role == 'user')
          ? role as String
          : null,
      token: json['token']?.toString() ?? '',
      onboardingCompleted: completed == true,
      isSubscribed: json['isSubscribed'] == true,
      tenantScope: json['user'] is Map && json['user']['tenantScope'] != null
          ? TenantScope.fromJson(
              Map<String, dynamic>.from(json['user']['tenantScope'] as Map),
            )
          : json['tenantScope'] is Map
          ? TenantScope.fromJson(
              Map<String, dynamic>.from(json['tenantScope'] as Map),
            )
          : null,
    );
  }
}

/// Authorization scope issued by the backend with a successful login.
///
/// A gym-admin tenant must come from this value; it must never be inferred
/// from an email address or a client-side role selection.
class TenantScope {
  final String? tenantId;
  final List<String> gymAdminTenantIds;
  final List<String> capabilities;

  const TenantScope({
    this.tenantId,
    required this.gymAdminTenantIds,
    required this.capabilities,
  });

  factory TenantScope.fromJson(Map<String, dynamic> json) {
    List<String> strings(dynamic value) => value is List
        ? value.map((entry) => entry.toString()).toList()
        : const <String>[];

    return TenantScope(
      tenantId: json['tenantId']?.toString(),
      gymAdminTenantIds: strings(json['gymAdminTenantIds']),
      capabilities: strings(json['capabilities']),
    );
  }
}
