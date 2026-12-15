import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/features/authentication/data/models/login_result_model.dart';

void main() {
  for (final (role, flags, expected)
      in <(String, Map<String, dynamic>, String?)>[
        ('user', {'onboardingCompleted': false}, 'user'),
        ('trainer', {'isProfile': false}, 'trainer'),
        ('trainer', {'isProfile': true, 'onboardingCompleted': false}, null),
        ('user', {'onboardingCompleted': true}, null),
        ('admin', {'onboardingCompleted': false}, null),
        ('trainer', {}, null),
        ('user', {}, null),
      ]) {
    test('Profile setup for $role with $flags', () {
      final login = LoginResultModel.fromJson({
        'user': {'role': role},
        ...flags,
      });
      expect(login.pendingProfileRole, expected);
    });
  }
}
