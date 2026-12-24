import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/constants/api_constants.dart';
import 'package:pler_to_pler_app/core/constants/app_constants.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/core/services/admin_mode_service.dart';
import 'package:pler_to_pler_app/core/services/cache_service.dart';
import 'package:pler_to_pler_app/core/utils/helpers/prefs_helper.dart';
import 'package:pler_to_pler_app/features/admin/presentation/controllers/admin_dashboard_controller.dart';

/// Key used to read/store the admin-specific JWT token.
/// Must match the constant declared in AdminDashboardController.
const String _kAdminTokenKey = 'adminToken';

class AdminBypassScreen extends StatefulWidget {
  final bool fromLogin;
  const AdminBypassScreen({super.key, this.fromLogin = false});

  @override
  State<AdminBypassScreen> createState() => _AdminBypassScreenState();
}

class _AdminBypassScreenState extends State<AdminBypassScreen> {
  final _codeController = TextEditingController();
  bool _loading = false;
  bool _useKeyboard = false;
  String _error = '';

  @override
  void dispose() {
    _codeController.dispose();
    super.dispose();
  }

  /// Calls the backend /auth/admin-bypass endpoint with the user's current JWT.
  /// On success the backend upgrades the account to admin role and returns a
  /// dedicated admin JWT that subsequent API calls use via Bearer auth.
  Future<bool> _callBackendBypass(String code) async {
    final userToken =
        Get.find<CacheService>().get<String>(AppConstants.accessToken);
    if ((userToken?.isEmpty ?? true)) {
      if (mounted) {
        setState(() =>
            _error = 'You must be logged in to activate admin mode.');
      }
      return false;
    }

    try {
      final dio = Dio(BaseOptions(
        baseUrl: ApiConstants.baseUrl,
        connectTimeout: const Duration(seconds: 12),
        receiveTimeout: const Duration(seconds: 12),
      ));

      final response = await dio.post(
        '/api/v1/auth/admin-bypass',
        data: {'code': code},
        options: Options(headers: {
          'Authorization': 'Bearer $userToken',
          'Content-Type': 'application/json',
        }),
      );
      if (!mounted) return false;

      final rawData = response.data;
      final data = rawData is Map
          ? Map<String, dynamic>.from(rawData)
          : <String, dynamic>{};
      if (data['success'] == true) {
        final rawPayload = data['data'];
        final payload = rawPayload is Map
            ? Map<String, dynamic>.from(rawPayload)
            : <String, dynamic>{};
        final adminToken = payload['token']?.toString();
        if (adminToken != null && adminToken.isNotEmpty) {
          await PrefsHelper.setString(_kAdminTokenKey, adminToken);
        }
        return mounted;
      }
      setState(() =>
          _error = data['message']?.toString() ?? 'Activation failed.');
      return false;
    } on DioException catch (error) {
      if (!mounted) return false;
      final rawError = error.response?.data;
      final errorData = rawError is Map
          ? Map<String, dynamic>.from(rawError)
          : <String, dynamic>{};
      setState(() => _error = errorData['message']?.toString() ??
          'Could not reach the server. Try again.');
      return false;
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Unexpected error. Please try again.');
      }
      return false;
    }
  }

  Future<void> _activate() async {
    if (_loading) return;
    final code = _codeController.text.trim();
    if (code.isEmpty) {
      setState(() => _error = 'Please enter the admin code');
      return;
    }

    setState(() {
      _loading = true;
      _error = '';
    });

    // ── Admin mode — validate with the backend ──
    final ok = await _callBackendBypass(code);
    if (!mounted) return;
    setState(() => _loading = false);

    if (!ok) return; // error already set in _callBackendBypass

    if (!Get.isRegistered<AdminModeService>()) {
      Get.put(AdminModeService(), permanent: true);
    }
    // Must be awaited: activate() schedules the toggle-pill overlay via
    // addPostFrameCallback after an async SharedPreferences read. Calling
    // this without awaiting let Get.offAll() below race ahead and tear down
    // the current screen before the pill could be scheduled/inserted --
    // the account was correctly promoted to admin but the pill never showed.
    await AdminModeService.to.activate();
    if (!mounted) return;
    if (!Get.isRegistered<AdminDashboardController>()) {
      Get.put(AdminDashboardController());
    }
    Get.snackbar(
      '🔓 Founders Access Granted',
      'Full Founders Access — lifetime admin privileges activated.',
      snackPosition: SnackPosition.BOTTOM,
      backgroundColor: Colors.green.shade800,
      colorText: Colors.white,
      duration: const Duration(seconds: 3),
    );
    Get.offAllNamed(AppRoute.bottonNavBar);
  }

  void _skip() {
    Get.offAllNamed(AppRoute.bottonNavBar);
  }

  void _dial(String? digit) {
    if (_loading) return;
    final code = _codeController.text;
    if (digit == null && code.isEmpty) return;
    setState(() {
      _codeController.text = digit == null
          ? String.fromCharCodes(code.runes.take(code.runes.length - 1))
          : '$code$digit';
      _error = '';
    });
  }

  Widget _key(String? digit) {
    return OutlinedButton(
      onPressed: _loading || (digit == null && _codeController.text.isEmpty)
          ? null
          : () => _dial(digit),
      style: OutlinedButton.styleFrom(
        shape: const CircleBorder(),
        minimumSize: const Size.square(52),
        padding: EdgeInsets.zero,
        backgroundColor: Colors.white70,
        foregroundColor: P2PColors.charcoal,
        side: const BorderSide(color: P2PColors.border),
      ),
      child: digit == null
          ? const Tooltip(
              message: 'Delete last character',
              child: Icon(Icons.backspace_outlined, size: 20),
            )
          : Text(digit, style: const TextStyle(fontSize: 23)),
    );
  }

  @override
  Widget build(BuildContext context) {
    return PearlScaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(24, 20, 24, 24),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 360),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Align(
                    alignment: AlignmentDirectional.centerEnd,
                    child: IconButton(
                      tooltip: 'Close',
                      icon: const Icon(Icons.close_rounded),
                      onPressed: _loading ? null : _skip,
                    ),
                  ),
                  Text(
                    'Admin Access',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: P2PColors.charcoal,
                      fontSize: 24.sp,
                      fontWeight: AppFontWeight.section,
                    ),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Enter your access code',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: P2PColors.secondaryText),
                  ),
                  const SizedBox(height: 18),
                  TextField(
                    controller: _codeController,
                    readOnly: !_useKeyboard || _loading,
                    autofocus: _useKeyboard,
                    obscureText: true,
                    enableSuggestions: false,
                    autocorrect: false,
                    textAlign: TextAlign.center,
                    textInputAction: TextInputAction.done,
                    onChanged: (_) => setState(() => _error = ''),
                    onSubmitted: (_) => _activate(),
                    decoration: InputDecoration(
                      labelText: 'Access code',
                      prefixIcon: const Icon(Icons.lock_outline),
                      errorText: _error.isEmpty ? null : _error,
                      errorMaxLines: 3,
                    ),
                  ),
                  const SizedBox(height: 12),
                  if (!_useKeyboard)
                    for (final row in const <List<String?>>[
                      ['1', '2', '3'],
                      ['4', '5', '6'],
                      ['7', '8', '9'],
                      ['', '0', null],
                    ])
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                          children: [
                            for (final digit in row)
                              if (digit == '')
                                const SizedBox(width: 52)
                              else
                                _key(digit),
                          ],
                        ),
                      ),
                  TextButton(
                    onPressed: _loading ? null : () {
                      FocusScope.of(context).unfocus();
                      setState(() => _useKeyboard = !_useKeyboard);
                    },
                    child: Text(_useKeyboard ? 'Use dial pad' : 'Use keyboard'),
                  ),
                  const SizedBox(height: 8),
                  FilledButton(
                    onPressed: _loading || _codeController.text.trim().isEmpty
                        ? null
                        : _activate,
                    child: _loading
                        ? const SizedBox.square(
                            dimension: 20,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Text('Activate'),
                  ),
                  TextButton(
                    onPressed: _loading ? null : _skip,
                    child: const Text('Skip'),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
