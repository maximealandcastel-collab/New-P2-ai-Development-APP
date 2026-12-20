import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/enums/loading_state.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/core/themes/brand_colors.dart';
import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'package:pler_to_pler_app/features/gyms/presentation/widgets/gym_brand_mesh.dart';
import 'package:pler_to_pler_app/core/utils/assets.gen.dart';
// import 'package:pler_to_pler_app/core/utils/helpers/toast_message_helper.dart';
import 'package:pler_to_pler_app/features/authentication/presentation/controllers/login_controller.dart';
import 'package:pler_to_pler_app/features/gyms/presentation/screens/gym_application_screen.dart';

class GymGatewayScreen extends StatefulWidget {
  const GymGatewayScreen({super.key});

  @override
  State<GymGatewayScreen> createState() => _GymGatewayScreenState();
}

class _GymGatewayScreenState extends State<GymGatewayScreen> {
  final LoginController _loginController = LoginController.to;
  final GlobalKey<FormState> _formKey = GlobalKey<FormState>();
  bool _obscurePassword = true;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: Stack(
          children: [
            const Positioned.fill(child: _EnterpriseBackdrop()),
            Positioned(
              top: 112.h,
              right: -102.w,
              child: IgnorePointer(
                child: Opacity(
                  opacity: .075,
                  child: Image.asset(
                    'assets/images/gym_photos/kmf_fitness_club_floor.jpg',
                    width: 300.w,
                    height: 420.h,
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                  ),
                ),
              ),
            ),
            Positioned(
              top: 92.h,
              left: 0,
              right: 0,
              height: 480.h,
              child: IgnorePointer(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.centerLeft,
                      end: Alignment.centerRight,
                      colors: [
                        Colors.white,
                        Colors.white.withValues(alpha: .98),
                        Colors.white.withValues(alpha: .94),
                        Colors.white.withValues(alpha: .68),
                      ],
                      stops: const [0, .50, .78, 1],
                    ),
                  ),
                ),
              ),
            ),
            SingleChildScrollView(
              padding: EdgeInsets.fromLTRB(28.w, 16.h, 28.w, 24.h),
              physics: const BouncingScrollPhysics(),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _buildBrandHeader(),
                  SizedBox(height: 20.h),
                  _buildHeader(),
                  SizedBox(height: 16.h),
                  _buildClaimGymCard(),
                  SizedBox(height: 18.h),
                  _buildRoleToggle(),
                  SizedBox(height: 22.h),
                  _buildCredentialLogin(),
                  SizedBox(height: 24.h),
                  _buildAdminActions(),
                  SizedBox(height: 24.h),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBrandHeader() {
    final primary = BrandColors.of(context).primary;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Image.asset(
              Assets.images.logo.path,
              width: 54.w,
              height: 54.w,
              fit: BoxFit.contain,
            ),
            SizedBox(width: 10.w),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text.rich(
                  TextSpan(
                    style: TextStyle(
                      fontSize: 23.sp,
                      height: 1,
                      fontWeight: AppFontWeight.section,
                      color: const Color(0xFF080A12),
                    ),
                    children: [
                      const TextSpan(text: 'P2P '),
                      TextSpan(text: 'FIT', style: TextStyle(color: primary)),
                    ],
                  ),
                ),
                SizedBox(height: 7.h),
                Text(
                  'T E C H    A I',
                  style: TextStyle(
                    fontSize: 8.sp,
                    fontWeight: FontWeight.w600,
                    letterSpacing: 3.5,
                    color: const Color(0xFF181A22),
                  ),
                ),
              ],
            ),
            const Spacer(),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  'A\nS T R O N G E R\nY O U\nT O G E T H E R',
                  textAlign: TextAlign.right,
                  style: TextStyle(
                    fontSize: 6.5.sp,
                    height: 1.42,
                    fontWeight: FontWeight.w600,
                    letterSpacing: 1.25,
                    color: const Color(0xFF343640),
                  ),
                ),
                SizedBox(height: 5.h),
                Container(width: 28.w, height: 2.h, color: primary),
              ],
            ),
          ],
        ),
        SizedBox(height: 9.h),
        Text(
          'F I T N E S S   ·   P E O P L E   ·   P R O G R E S S',
          style: TextStyle(
            fontSize: 7.2.sp,
            fontWeight: FontWeight.w500,
            letterSpacing: 2.15,
            color: const Color(0xFF898B96),
          ),
        ),
      ],
    );
  }

  Widget _buildHeader() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Welcome to P2P Fitness',
          style: TextStyle(
            fontSize: 28.sp,
            fontWeight: FontWeight.w500,
            color: const Color(0xFF090B14),
            letterSpacing: -.8,
            height: 1.08,
          ),
        ),
        SizedBox(height: 7.h),
        Text(
          'Sign in to access your gym and trainers.',
          style: TextStyle(
            fontSize: 13.sp,
            height: 1.3,
            fontWeight: FontWeight.w400,
            color: const Color(0xFF71717D),
          ),
        ),
      ],
    );
  }

  Widget _buildClaimGymCard() {
    final primary = BrandColors.of(context).primary;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(14.r),
        onTap: () => Get.to(() => const GymApplicationScreen()),
        child: Ink(
          padding: EdgeInsets.symmetric(horizontal: 13.w, vertical: 12.h),
          decoration: BoxDecoration(
            gradient: GymBrandMesh.surface(Colors.white, primary),
            borderRadius: BorderRadius.circular(14.r),
            border: Border.all(color: const Color(0xFFFFE2D2)),
          ),
          child: Row(
            children: [
              Container(
                width: 36.r,
                height: 36.r,
                decoration: BoxDecoration(
                  color: primary.withValues(alpha: .10),
                  borderRadius: BorderRadius.circular(10.r),
                ),
                child: Icon(Icons.domain_outlined, color: primary, size: 20.sp),
              ),
              SizedBox(width: 11.w),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Claim Your Gym',
                      style: TextStyle(
                        fontSize: 13.5.sp,
                        fontWeight: FontWeight.w600,
                        color: const Color(0xFF171820),
                      ),
                    ),
                    SizedBox(height: 3.h),
                    Text(
                      'Bring your gym to P2P with a direct partnership.',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 10.5.sp,
                        height: 1.3,
                        color: const Color(0xFF737580),
                      ),
                    ),
                  ],
                ),
              ),
              SizedBox(width: 8.w),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Container(
                    padding: EdgeInsets.symmetric(horizontal: 9.w, vertical: 7.h),
                    decoration: P2PAccentPill.decoration(radius: 12.r),
                    child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        'Claim gym',
                        style: TextStyle(
                          fontSize: 10.5.sp,
                          fontWeight: FontWeight.w600,
                          color: Colors.white,
                        ),
                      ),
                      SizedBox(width: 3.w),
                      Icon(Icons.arrow_forward_rounded, size: 14.sp, color: Colors.white),
                    ],
                  ),
                  ),
                  SizedBox(height: 5.h),
                  Text(
                    'TARGETED PARTNERSHIP',
                    style: TextStyle(
                      fontSize: 6.5.sp,
                      fontWeight: FontWeight.w600,
                      letterSpacing: .7,
                      color: const Color(0xFF777984),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildRoleToggle() {
    final primary = BrandColors.of(context).primary;
    const icons = <String, IconData>{
      'Trainer': Icons.fitness_center_rounded,
      'User': Icons.person_rounded,
      'Gym': Icons.apartment_rounded,
    };
    const roles = ['Trainer', 'User', 'Gym'];
    return SizedBox(
      height: 64.h,
      child: Row(
        children: List.generate(5, (index) {
          if (index.isOdd) {
            return Container(
              width: 1,
              height: 30.h,
              color: const Color(0xFFE3E4E8),
            );
          }
          final role = roles[index ~/ 2];
          final isSelected = role == 'Gym';
          return Expanded(
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: () {
                if (role != 'Gym') {
                  _loginController.setRole(role);
                  Get.offNamed(AppRoute.loginScreen);
                }
              },
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    icons[role],
                    size: 20.sp,
                    color: isSelected ? primary : const Color(0xFF686A75),
                  ),
                  SizedBox(height: 5.h),
                  Text(
                    role,
                    style: TextStyle(
                      fontSize: 11.5.sp,
                      fontWeight: FontWeight.w500,
                      color: isSelected ? primary : const Color(0xFF686A75),
                    ),
                  ),
                  SizedBox(height: 8.h),
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    height: 1.5.h,
                    margin: EdgeInsets.symmetric(horizontal: 14.w),
                    color: isSelected ? primary : Colors.transparent,
                  ),
                ],
              ),
            ),
          );
        }),
      ),
    );
  }

  Future<void> _loginWithGymCredentials() async {
    await _loginController.login(formKey: _formKey);
  }

  Widget _buildCredentialLogin() {
    final primary = BrandColors.of(context).primary;
    InputDecoration fieldDecoration({
      required String hint,
      required IconData icon,
      Widget? suffix,
    }) {
      OutlineInputBorder border(Color color) => OutlineInputBorder(
            borderRadius: BorderRadius.circular(14.r),
            borderSide: BorderSide(color: color),
          );
      return InputDecoration(
        hintText: hint,
        hintStyle: TextStyle(
          fontSize: 12.5.sp,
          fontWeight: FontWeight.w400,
          color: const Color(0xFFB5B6BE),
        ),
        filled: true,
        fillColor: Colors.white.withValues(alpha: .90),
        isDense: true,
        contentPadding: EdgeInsets.symmetric(vertical: 15.h),
        prefixIcon: Icon(icon, size: 19.sp, color: const Color(0xFF696B76)),
        prefixIconConstraints: BoxConstraints(minWidth: 48.w),
        suffixIcon: suffix,
        border: border(const Color(0xFFE4E5E9)),
        enabledBorder: border(const Color(0xFFE4E5E9)),
        focusedBorder: border(primary.withValues(alpha: .72)),
        errorBorder: border(const Color(0xFFE95454)),
        focusedErrorBorder: border(const Color(0xFFE95454)),
        errorStyle: TextStyle(fontSize: 10.sp, height: 1.1),
      );
    }

    return Form(
      key: _formKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextFormField(
            controller: _loginController.emailController,
            keyboardType: TextInputType.emailAddress,
            textInputAction: TextInputAction.next,
            autofillHints: const [AutofillHints.username, AutofillHints.email],
            autovalidateMode: AutovalidateMode.onUserInteraction,
            cursorColor: primary,
            style: TextStyle(
              fontSize: 13.sp,
              fontWeight: FontWeight.w400,
              color: const Color(0xFF22242D),
            ),
            decoration: fieldDecoration(
              hint: 'Username (email)',
              icon: Icons.person_outline_rounded,
            ),
            validator: (value) {
              final email = value?.trim() ?? '';
              if (email.isEmpty) return 'Enter your email address';
              if (!GetUtils.isEmail(email)) return 'Enter a valid email address';
              return null;
            },
          ),
          SizedBox(height: 12.h),
          TextFormField(
            controller: _loginController.passwordController,
            obscureText: _obscurePassword,
            autofillHints: const [AutofillHints.password],
            textInputAction: TextInputAction.done,
            autovalidateMode: AutovalidateMode.onUserInteraction,
            onFieldSubmitted: (_) => _loginWithGymCredentials(),
            cursorColor: primary,
            style: TextStyle(
              fontSize: 13.sp,
              fontWeight: FontWeight.w400,
              color: const Color(0xFF22242D),
            ),
            decoration: fieldDecoration(
              hint: 'Password',
              icon: Icons.lock_outline_rounded,
              suffix: IconButton(
                tooltip: _obscurePassword ? 'Show password' : 'Hide password',
                splashRadius: 18.r,
                onPressed: () =>
                    setState(() => _obscurePassword = !_obscurePassword),
                icon: Icon(
                  _obscurePassword
                      ? Icons.visibility_off_outlined
                      : Icons.visibility_outlined,
                  size: 19.sp,
                  color: const Color(0xFF696B76),
                ),
              ),
            ),
            validator: (value) =>
                (value?.isEmpty ?? true) ? 'Enter your password' : null,
          ),
          SizedBox(height: 14.h),
          Row(
            children: [
              Obx(
                () => GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: _loginController.toggleSaveLogin,
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 180),
                    width: 20.w,
                    height: 20.w,
                    decoration: BoxDecoration(
                      color: _loginController.saveLogin.value
                          ? primary
                          : Colors.white,
                      borderRadius: BorderRadius.circular(6.r),
                      border: Border.all(
                        color: _loginController.saveLogin.value
                            ? primary
                            : const Color(0xFFD7D9DE),
                      ),
                    ),
                    child: _loginController.saveLogin.value
                        ? Icon(Icons.check_rounded, color: Colors.white, size: 14.sp)
                        : null,
                  ),
                ),
              ),
              SizedBox(width: 8.w),
              GestureDetector(
                onTap: _loginController.toggleSaveLogin,
                child: Text(
                  'Remember me',
                  style: TextStyle(
                    fontSize: 12.sp,
                    fontWeight: FontWeight.w400,
                    color: const Color(0xFF74747F),
                  ),
                ),
              ),
              const Spacer(),
              GestureDetector(
                onTap: () => Get.toNamed(AppRoute.forgotScreen),
                child: Text(
                  'Forgot password?',
                  style: TextStyle(
                    color: primary,
                    fontSize: 12.sp,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ),
            ],
          ),
          SizedBox(height: 24.h),
          Obx(() {
            final loading = _loginController.loginState == LoadingState.loading;
            return Center(
              child: GestureDetector(
                onTap: loading ? null : _loginWithGymCredentials,
                child: AnimatedOpacity(
                  duration: const Duration(milliseconds: 180),
                  opacity: loading ? .72 : 1,
                  child: Container(
                    width: 168.w,
                    height: 44.h,
                    decoration: P2PAccentPill.decoration(radius: 999.r),
                  child: Center(
                      child: loading
                          ? SizedBox(
                              width: 19.w,
                              height: 19.w,
                              child: const CircularProgressIndicator(
                                strokeWidth: 2.2,
                                color: Colors.white,
                              ),
                            )
                          : Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  'Log in',
                                  style: TextStyle(
                                    fontSize: 14.sp,
                                    fontWeight: FontWeight.w500,
                                    color: Colors.white,
                                  ),
                                ),
                                SizedBox(width: 9.w),
                                Icon(
                                  Icons.arrow_forward_rounded,
                                  color: Colors.white,
                                  size: 18.sp,
                                ),
                              ],
                            ),
                    ),
                  ),
                ),
              ),
            );
          }),
          SizedBox(height: 18.h),
          Center(
            child: GestureDetector(
              onTap: () => Get.toNamed(AppRoute.signUpScreen),
              child: Text.rich(
                TextSpan(
                  text: 'New to P2P Fit? ',
                  style: TextStyle(
                    fontSize: 12.5.sp,
                    fontWeight: FontWeight.w400,
                    color: const Color(0xFF8A8B94),
                  ),
                  children: [
                    TextSpan(
                      text: 'Create account',
                      style: TextStyle(
                        color: primary,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          SizedBox(height: 22.h),
          Row(
            children: [
              const Expanded(child: Divider(color: Color(0xFFDADCE1))),
              Padding(
                padding: EdgeInsets.symmetric(horizontal: 12.w),
                child: Text(
                  'O R   C O N T I N U E   W I T H',
                  style: TextStyle(
                    fontSize: 7.2.sp,
                    fontWeight: FontWeight.w600,
                    letterSpacing: 1.55,
                    color: const Color(0xFF777985),
                  ),
                ),
              ),
              const Expanded(child: Divider(color: Color(0xFFDADCE1))),
            ],
          ),
          SizedBox(height: 17.h),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              _EnterpriseSocialButton(
                icon: Icon(Icons.apple, color: Colors.black, size: 25.sp),
                onTap: () => _socialUnavailable('Apple'),
              ),
              SizedBox(width: 18.w),
              _EnterpriseSocialButton(
                icon: SvgPicture.asset(
                  'assets/icons/google_g.svg',
                  width: 23.r,
                  height: 23.r,
                ),
                onTap: () => _socialUnavailable('Google'),
              ),
              SizedBox(width: 18.w),
              _EnterpriseSocialButton(
                icon: Icon(
                  Icons.facebook_rounded,
                  color: const Color(0xFF0866FF),
                  size: 24.sp,
                ),
                onTap: () => _socialUnavailable('Meta'),
              ),
            ],
          ),
        ],
      ),
    );
  }

  void _socialUnavailable(String provider) {
    Get.snackbar(
      '$provider sign-in',
      '$provider sign-in is not available yet. Please use email and password.',
      snackPosition: SnackPosition.BOTTOM,
    );
  }

  Widget _buildAdminActions() {
    return Row(
      children: [
        Expanded(
        child: _buildAdminButton(
            icon: Icons.shield_outlined,
            title: 'Admin Demo Login',
            subtitle: 'Use approved demo credentials',
            onTap: _loginWithGymCredentials,
          ),
        ),
        SizedBox(width: 10.w),
        Expanded(
          child: _buildAdminButton(
            icon: Icons.login_outlined,
            title: 'Gym Admin Login',
            subtitle: 'Use your facility credentials',
            onTap: _loginWithGymCredentials,
          ),
        ),
      ],
    );
  }

  Widget _buildAdminButton({
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: EdgeInsets.symmetric(horizontal: 9.w, vertical: 10.h),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(11.r),
          border: Border.all(color: const Color(0xFFE7E8EC)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: .018),
              blurRadius: 5,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Row(
          children: [
            Icon(icon, size: 18.sp, color: const Color(0xFF454750)),
            SizedBox(width: 7.w),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TextStyle(
                      fontSize: 10.sp,
                      fontWeight: FontWeight.w600,
                      color: const Color(0xFF20212A),
                    ),
                  ),
                  SizedBox(height: 2.h),
                  Text(
                    subtitle,
                    style: TextStyle(
                      fontSize: 8.5.sp,
                      color: const Color(0xFF777985),
                    ),
                  ),
                ],
              ),
            ),
            Icon(Icons.chevron_right, size: 14.sp, color: Colors.black38),
          ],
        ),
      ),
    );
  }

}

class _EnterpriseBackdrop extends StatelessWidget {
  const _EnterpriseBackdrop();

  @override
  Widget build(BuildContext context) {
    return const DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Color(0xFFFFFFFF),
            Color(0xFFFFFFFF),
            Color(0xFFFFFCFA),
            Color(0xFFFFF8F3),
          ],
          stops: [0, .46, .78, 1],
        ),
      ),
    );
  }
}

class _EnterpriseSocialButton extends StatelessWidget {
  const _EnterpriseSocialButton({
    required this.icon,
    required this.onTap,
  });

  final Widget icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onTap,
        child: Ink(
          width: 46.w,
          height: 46.w,
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: .96),
            shape: BoxShape.circle,
            border: Border.all(color: const Color(0xFFF0F0F2)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: .045),
                blurRadius: 9,
                offset: const Offset(0, 3),
              ),
            ],
          ),
          child: Center(child: icon),
        ),
      ),
    );
  }
}
