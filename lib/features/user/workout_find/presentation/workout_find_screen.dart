import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:pler_to_pler_app/features/gyms/data/services/enterprise_service.dart';
import 'package:pler_to_pler_app/features/user/workout/data/models/facility_workout_filter.dart';
import 'package:pler_to_pler_app/core/themes/brand_colors.dart';
import 'dart:async';
import 'dart:math';
import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/widgets/tenant_flow_actions.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get_core/src/get_main.dart';
import 'package:get/get_navigation/src/extension_navigation.dart';
import 'package:pler_to_pler_app/features/trainer/createExercisePlan/presentation/screen/create_exercise_plan_screen.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/services/api_urls.dart';
import 'package:pler_to_pler_app/services/logger.dart';
import 'package:pler_to_pler_app/services/network/api_client.dart';

final workoutGenerationLog = logger(WorkoutFinderFlow);

String _newWorkoutTraceId(String stage) {
  final timestamp = DateTime.now().millisecondsSinceEpoch.toRadixString(36);
  final nonce = Random().nextInt(0xFFFFFF).toRadixString(16).padLeft(6, '0');
  return '$stage-$timestamp-$nonce';
}

void _logWorkoutHandoff(
  String traceId,
  String event, [
  Map<String, Object?> details = const {},
]) {
  workoutGenerationLog.i('[WORKOUT_GENERATION][$event] ${{
    'traceId': traceId,
    ...details,
  }}');
}

Map<String, dynamic>? _asStringMap(dynamic value) {
  return value is Map ? Map<String, dynamic>.from(value) : null;
}

class _WorkoutGenerationFailure implements Exception {
  final String code;
  final String userMessage;

  const _WorkoutGenerationFailure(this.code, this.userMessage);

  @override
  String toString() => code;
}

_WorkoutGenerationFailure _responseFailure(
  dynamic response,
  String code,
  String fallbackMessage,
) {
  final body = _asStringMap(response.body);
  final serverMessage = body?['message']?.toString().trim();
  final statusMessage = response.statusText?.toString().trim();
  return _WorkoutGenerationFailure(
    code,
    serverMessage?.isNotEmpty == true
        ? serverMessage!
        : statusMessage?.isNotEmpty == true
            ? statusMessage!
            : fallbackMessage,
  );
}

// ─── Entry point ─────────────────────────────────────────────────────────────
class WorkoutFinderFlow extends StatefulWidget {
  const WorkoutFinderFlow({super.key, this.facilityFilter, this.trainerId});
  final String? trainerId;

  final FacilityWorkoutFilter? facilityFilter;

  @override
  State<WorkoutFinderFlow> createState() => _WorkoutFinderFlowState();
}

class _WorkoutFinderFlowState extends State<WorkoutFinderFlow> {
  int _step = 0; // 0-based (0..8)
  final int _totalSteps = 9;
  String? _workoutId;
  List<Map<String, dynamic>> _splitOptions = [];
  String? _selectedSplitId;
  bool _generationInFlight = false;
  late FacilityWorkoutFilter? _facilityFilter = widget.facilityFilter;
  String? _facilityName;
  bool _loadingFacility = false;

  Future<void> _chooseFacility() async {
    setState(() => _loadingFacility = true);
    try {
      final data = await EnterpriseService.instance.request('/enterprise/facilities');
      final facilities = (data['items'] as List? ?? []).whereType<Map>().toList();
      if (!mounted) return;
      final selected = await showDialog<Map>(context: context, builder: (context) => SimpleDialog(
        title: const Text('Choose your facility'),
        children: [
          SimpleDialogOption(onPressed: () => Navigator.pop(context, <String, dynamic>{}), child: const Text('Use my own equipment')),
          if (facilities.isEmpty) const Padding(padding: EdgeInsets.all(16), child: Text('No active gym memberships are available.')),
          for (final facility in facilities) SimpleDialogOption(
            onPressed: () => Navigator.pop(context, facility), child: Text(facility['name']?.toString() ?? 'Facility')),
        ],
      ));
      if (selected == null || !mounted) return;
      if (selected.isEmpty) {
        setState(() { _facilityFilter = null; _facilityName = null; _selectedEquipment.clear(); });
        return;
      }
      final id = selected['facilityId'] as String;
      final inventory = await EnterpriseService.instance.request('/enterprise/facilities/${Uri.encodeComponent(id)}/inventory');
      if (!mounted) return;
      setState(() {
        _facilityFilter = FacilityWorkoutFilter(facilityId: id, equipment: (inventory['equipment'] as List).cast<String>());
        _facilityName = selected['name']?.toString();
        _selectedLocations..clear()..add('Gym');
        _selectedEquipment.clear();
      });
    } catch (_) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Could not load your gym inventory. Please retry.')));
    } finally { if (mounted) setState(() => _loadingFacility = false); }
  }

  List<String> get _availableEquipment => _facilityFilter == null ? _equipment :
    {..._facilityFilter!.equipment.where((e) => e != 'others' && e != 'bodyweight_only').map((e) => e.replaceAll('_', ' ')), 'No equipment'}.toList();


  // ── Step 1: Goals
  final List<String> _goals = [
    'Build Muscle', 'Lose Fat', 'Improve Mobility', 'Improve Posture',
    'Pain Relief', 'Increase Strength', 'Flexibility', 'Endurance',
    'Low Impact', 'Just Get Started (beginner-friendly)',
  ];
  final Set<String> _selectedGoals = {};

  // ── Step 2: Focus areas
  final List<String> _areas = [
    'Chest', 'Back', 'Shoulders', 'Legs', 'Abs/Core',
    'Full body', 'Lower back', 'Neck',
  ];
  final Set<String> _selectedAreas = {};

  // ── Step 3: Location
  final List<String> _locations = ['Home', 'Gym', 'Office', 'Outdoor'];
  final Set<String> _selectedLocations = {};

  // ── Step 4: Equipment
  final List<String> _equipment = [
    'Dumbbells', 'Resistance Bands', 'Cable Machine', 'Treadmill',
    'Bench', 'Others', 'No equipment',
  ];
  final Set<String> _selectedEquipment = {};
  final Set<String> _trainingStyles = {};

  // ── Step 5: Intensity & Duration
  String _intensity = 'Medium';
  double _duration = 30;

  String _slug(String v) => v
      .toLowerCase()
      .replaceAll('/', '_')
      .replaceAll(RegExp(r'[^a-z0-9]+'), '_')
      .replaceAll(RegExp(r'^_|_$'), '');

  String _goalValue(String value) => {
        'Build Muscle': 'muscle_gain',
        'Lose Fat': 'weight_loss',
        'Improve Mobility': 'flexibility',
        'Improve Posture': 'maintain_physique',
        'Pain Relief': 'flexibility',
        'Increase Strength': 'strength',
        'Flexibility': 'flexibility',
        'Endurance': 'endurance',
        'Low Impact': 'maintain_physique',
        'Just Get Started (beginner-friendly)': 'maintain_physique',
      }[value] ??
      _slug(value);

  String _focusValue(String value) => {
        'Abs/Core': 'core',
        'Lower back': 'back',
        'Neck': 'shoulders',
      }[value] ??
      _slug(value);

  String _locationValue(String value) =>
      value == 'Gym' ? 'full_gym' : _slug(value);

  String _intensityValue(String value) => {
        'Easy': 'light',
        'Medium': 'moderate',
        'Hard': 'intense',
      }[value] ??
      _slug(value);

  void _next() {
    if (_step < _totalSteps - 1) {
      setState(() {
        _step++;
        if (_step == 6) _generationInFlight = true;
      });
    }
  }

  void _back() {
    if ((_step == 6 || _step == 8) && _generationInFlight) {
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          const SnackBar(
            content: Text(
              'Generation is in progress. Please wait for this step to finish.',
            ),
            duration: Duration(seconds: 2),
          ),
        );
      return;
    }
    if (_step == 8) {
      setState(() {
        _step = 7;
        _generationInFlight = false;
      });
      return;
    }
    if (_step == 0) {
      Navigator.of(context).maybePop();
      return;
    }
    if (_step >= 6) {
      setState(() {
        _step = 5;
        _workoutId = null;
        _splitOptions = [];
        _selectedSplitId = null;
      });
      return;
    }
    setState(() => _step--);
  }

  void _skip() {
    if (_step == 0) {
      setState(() => _trainingStyles.clear());
      _next();
    } else if (_step < 6) {
      _next();
    }
  }

  Map<String, dynamic> get _workoutPayload => _facilityFilter?.applyToPayload(
        _personalWorkoutPayload,
      ) ?? _personalWorkoutPayload;

  Map<String, dynamic> get _personalWorkoutPayload => {
        if (widget.trainerId != null) 'trainerId': widget.trainerId,
        "goal": _selectedGoals.isEmpty
            ? ["maintain_physique"]
            : _selectedGoals.map(_goalValue).toList(),
        "focusArea": _selectedAreas.isEmpty
            ? ["full_body"]
            : _selectedAreas.map(_focusValue).toList(),
        "workout_environment": _selectedLocations.isEmpty
            ? ["home"]
            : _selectedLocations.map(_locationValue).toList(),
        "equipment_availablity": _selectedEquipment.isEmpty
            ? ["no_equipment"]
            : _selectedEquipment.map(_slug).toList(),
        "workout_intensity": [_intensityValue(_intensity)],
        "duration": _duration.toInt(),
        "date": DateTime.now().toIso8601String().split('T').first,
        "workoutPreferences": {
          // The current questionnaire does not ask weekly availability.
          // The backend also accepts 2-6 from future clients.
          "daysPerWeek": 3,
          "trainingStyles": _trainingStyles.toList(),
        },
      };

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: _step == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _back();
      },
      child: PearlScaffold(
        arc: PearlArc.upperRight,
        secondaryArc: PearlArc.lowerLeft,
        backgroundColor: _step == 7 ? Colors.white : Theme.of(context).scaffoldBackgroundColor,
        body: SafeArea(
          child: Column(
            children: [
              if (_step == 7)
                Align(alignment: Alignment.centerLeft, child: BackButton(onPressed: _back))
              else
                _TopBar(
                step: _step,
                total: _totalSteps,
                onBack: _back,
              ),
              Expanded(child: _buildStep()),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildStep() {
    switch (_step) {
      case 0:
        return _TrainingStylesStep(
          selectedStyles: _trainingStyles,
          onToggle: (value) => setState(() {
            _trainingStyles.contains(value)
                ? _trainingStyles.remove(value)
                : _trainingStyles.add(value);
          }),
          onNext: _next,
          onSkip: _skip,
        );
      case 1:
        return _SelectionStep(
          title: 'Choose Your Goals',
          subtitle: 'What you want to achieve from the workout',
          options: _goals,
          selected: _selectedGoals,
          onToggle: (v) => setState(() =>
          _selectedGoals.contains(v) ? _selectedGoals.remove(v) : _selectedGoals.add(v)),
          onNext: _next,
          onSkip: _skip,
        );
      case 2:
        return _SelectionStep(
          title: 'Which areas do you want to focus on?',
          subtitle: 'Which area of your body you want to improve from the exercise.',
          options: _areas,
          selected: _selectedAreas,
          onToggle: (v) => setState(() =>
          _selectedAreas.contains(v) ? _selectedAreas.remove(v) : _selectedAreas.add(v)),
          onNext: _next,
          onSkip: _skip,
        );
      case 3:
        return Column(children: [
          TextButton.icon(onPressed: _loadingFacility ? null : _chooseFacility,
            icon: const Icon(Icons.fitness_center),
            label: Text(_loadingFacility ? 'Loading facilities…' : (_facilityName ?? 'Choose a gym inventory'))),
          Expanded(child: _SelectionStep(
          title: 'Where are you working out today?',
          subtitle: 'What you want to achieve from the workout',
          options: _locations,
          selected: _selectedLocations,
          onToggle: (v) => setState(() =>
          _selectedLocations.contains(v) ? _selectedLocations.remove(v) : _selectedLocations.add(v)),
          onNext: _next,
          onSkip: _skip,
        )),
        ]);
      case 4:
        return _SelectionStep(
          title: 'What equipment do you have available?',
          subtitle: "What workout you can do with available equipment's",
          options: _availableEquipment,
          selected: _selectedEquipment,
          onToggle: (v) => setState(() =>
          _selectedEquipment.contains(v) ? _selectedEquipment.remove(v) : _selectedEquipment.add(v)),
          onNext: _next,
          onSkip: _skip,
        );
      case 5:
        return _IntensityDurationStep(
          intensity: _intensity,
          duration: _duration,
          onIntensityChanged: (v) => setState(() => _intensity = v),
          onDurationChanged: (v) => setState(() => _duration = v),
          onNext: _next,
        );
      case 6:
        return _SplitLoadingStep(
          onEdit: _back,
          payload: _workoutPayload,
          existingWorkoutId: _workoutId,
          onWorkoutCreated: (workoutId) => _workoutId = workoutId,
          onLoadingChanged: (loading) {
            if (!mounted || _step != 6 || _generationInFlight == loading) {
              return;
            }
            setState(() => _generationInFlight = loading);
          },
          onLoaded: (workoutId, options) {
            if (!mounted) return;
            setState(() {
              _workoutId = workoutId;
              _splitOptions = options;
              _selectedSplitId = null;
              _generationInFlight = false;
              _step = 7;
            });
          },
        );
      case 7:
        return _SplitSelectionStep(
          options: _splitOptions,
          selectedSplitId: _selectedSplitId,
          onSelected: (id) => setState(() => _selectedSplitId = id),
          onNext: () {
            if (_selectedSplitId == null) return;
            setState(() {
              _step = 8;
              _generationInFlight = true;
            });
          },
        );
      case 8:
        return _ProgramLoadingStep(
          onEdit: _back,
          workoutId: _workoutId!,
          trainerId: widget.trainerId,
          selectedSplitId: _selectedSplitId!,
          onLoadingChanged: (loading) {
            if (!mounted || _step != 8 || _generationInFlight == loading) {
              return;
            }
            setState(() => _generationInFlight = loading);
          },
        );
      default:
        return const SizedBox();
    }
  }
}

// ─── Top Bar ─────────────────────────────────────────────────────────────────
class _TopBar extends StatelessWidget {
  final int step;
  final int total;
  final VoidCallback onBack;

  const _TopBar({
    required this.step,
    required this.total,
    required this.onBack,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.symmetric(horizontal: 16.w, vertical: 12.h),
      child: Row(
        children: [
          // Back button
          Semantics(
            button: true,
            label: 'Go back',
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: onBack,
              child: Container(
                width: 34.w,
                height: 34.h,
                decoration: BoxDecoration(
                  color: Colors.white,
                  shape: BoxShape.circle,
                  boxShadow: [BoxShadow(color: Colors.black12, blurRadius: 4)],
                ),
                child: Icon(Icons.chevron_left, size: 20.sp),
              ),
            ),
          ),
          SizedBox(width: 12.w),

          // Progress segments
          Expanded(
            child: Row(
              children: List.generate(total, (i) {
                final filled = i <= step;
                return Expanded(
                  child: Container(
                    margin: EdgeInsets.only(right: i < total - 1 ? 4.w : 0),
                    height: 4.h,
                    decoration: BoxDecoration(
                      color: filled ? BrandColors.of(context).primary : Colors.black12,
                      borderRadius: BorderRadius.circular(2.r),
                    ),
                  ),
                );
              }),
            ),
          ),


        ],
      ),
    );
  }
}

// ─── Step 0: Training style filter ────────────────────────────────────────────
class _TrainingStylesStep extends StatelessWidget {
  final Set<String> selectedStyles;
  final ValueChanged<String> onToggle;
  final VoidCallback onNext;
  final VoidCallback onSkip;

  const _TrainingStylesStep({
    required this.selectedStyles,
    required this.onToggle,
    required this.onNext,
    required this.onSkip,
  });

  static const styles = <Map<String, String>>[
    {
      'id': 'boxing',
      'title': 'Boxing & Combat',
      'subtitle': 'Boxing, MMA, Kickboxing, Muay Thai',
    },
    {
      'id': 'calisthenics',
      'title': 'Calisthenics',
      'subtitle': 'Bodyweight, Street Workout',
    },
    {
      'id': 'weight_lifting',
      'title': 'Weight Lifting',
      'subtitle': 'Strength, Hypertrophy, Powerlifting',
    },
    {
      'id': 'wrestling',
      'title': 'Wrestling',
      'subtitle': 'Technique, Conditioning, Takedowns',
    },
    {
      'id': 'hiit',
      'title': 'HIIT',
      'subtitle': 'High Intensity Interval Training',
    },
    {
      'id': 'yoga',
      'title': 'Yoga',
      'subtitle': 'Mind-Body, Balance, Recovery',
    },
    {
      'id': 'pilates',
      'title': 'Pilates',
      'subtitle': 'Core Strength, Stability',
    },
    {
      'id': 'mobility',
      'title': 'Mobility',
      'subtitle': 'Movement, Flexibility, Injury Prevention',
    },
    {
      'id': 'functional_training',
      'title': 'Functional Training',
      'subtitle': 'Real-World Movement, Athletic Performance',
    },
    {
      'id': 'cardio',
      'title': 'Cardio',
      'subtitle': 'Endurance, Conditioning, Stamina',
    },
    {
      'id': 'sports_performance',
      'title': 'Sports Performance',
      'subtitle': 'Speed, Agility, Explosiveness',
    },
    {
      'id': 'rehabilitation',
      'title': 'Rehabilitation',
      'subtitle': 'Pain Relief, Recovery, Return to Activity',
    },
  ];

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Expanded(
          child: GridView.builder(
            padding: EdgeInsets.fromLTRB(20.w, 16.h, 20.w, 24.h),
            gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              mainAxisSpacing: 14.h,
              crossAxisSpacing: 14.w,
              childAspectRatio: .9,
            ),
            itemCount: styles.length,
            itemBuilder: (context, index) {
              final style = styles[index];
              final id = style['id']!;
              return _TrainingStyleCard(
                title: style['title']!,
                subtitle: style['subtitle']!,
                imagePath: 'assets/images/training_styles/$id.png',
                isSelected: selectedStyles.contains(id),
                onTap: () => onToggle(id),
              );
            },
          ),
        ),
        Padding(
          padding: EdgeInsets.fromLTRB(20.w, 10.h, 20.w, 18.h),
          child: TenantFlowActions(onNext: onNext, onSkip: onSkip),
        ),
      ],
    );
  }
}

class _TrainingStyleCard extends StatelessWidget {
  final String title;
  final String subtitle;
  final String imagePath;
  final bool isSelected;
  final VoidCallback onTap;

  const _TrainingStyleCard({
    required this.title,
    required this.subtitle,
    required this.imagePath,
    required this.isSelected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: isSelected,
      label: '$title. $subtitle',
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            color: const Color(0xFF1D1D1D),
            borderRadius: BorderRadius.circular(18.r),
            border: Border.all(
              color: isSelected
                  ? TenantBrandService.to.theme.selectedState
                  : Colors.transparent,
              width: 2,
            ),
          ),
          child: Stack(
            fit: StackFit.expand,
            children: [
              Image.asset(
                imagePath,
                fit: BoxFit.cover,
                filterQuality: FilterQuality.medium,
                errorBuilder: (_, __, ___) =>
                    const ColoredBox(color: Color(0xFF1D1D1D)),
              ),
              const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      Color(0x14000000),
                      Color(0x52000000),
                      Color(0xD9000000),
                    ],
                    stops: [0, .5, 1],
                  ),
                ),
              ),
              Positioned(
                top: 12.h,
                right: 12.w,
                child: Container(
                  width: 20.w,
                  height: 20.w,
                  decoration: BoxDecoration(
                    color: isSelected
                        ? TenantBrandService.to.theme.selectedState
                        : Colors.black.withOpacity(.18),
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: isSelected
                          ? TenantBrandService.to.theme.selectedState
                          : Colors.white.withOpacity(.65),
                    ),
                  ),
                  child: isSelected
                      ? Icon(Icons.check, color: Colors.white, size: 13.sp)
                      : null,
                ),
              ),
              Positioned(
                left: 16.w,
                right: 16.w,
                bottom: 15.h,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 18.sp,
                        height: 1.12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    SizedBox(height: 6.h),
                    Text(
                      subtitle,
                      maxLines: 3,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: Colors.white.withOpacity(.9),
                        fontSize: 11.sp,
                        height: 1.25,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ─── Generic Selection Step ───────────────────────────────────────────────────
class _SelectionStep extends StatelessWidget {
  final String title;
  final String subtitle;
  final List<String> options;
  final Set<String> selected;
  final ValueChanged<String> onToggle;
  final VoidCallback onNext;
  final VoidCallback? onSkip;

  const _SelectionStep({
    required this.title,
    required this.subtitle,
    required this.options,
    required this.selected,
    required this.onToggle,
    required this.onNext,
    this.onSkip,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Title
        Padding(
          padding: EdgeInsets.symmetric(horizontal: 20.w),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(height: 8.h),
              Text(
                title,
                style: TextStyle(
                  fontSize: 19.sp,
                  fontWeight: FontWeight.w600,
                  color: Colors.black,
                  height: 1.3,
                ),
              ),
              SizedBox(height: 6.h),
              Text(
                subtitle,
                style: TextStyle(
                  fontSize: 13.sp,
                  color: Colors.grey.shade600,
                ),
              ),
              SizedBox(height: 20.h),
            ],
          ),
        ),

        // Options
        Expanded(
          child: ListView.separated(
            padding: EdgeInsets.symmetric(horizontal: 20.w),
            itemCount: options.length,
            separatorBuilder: (_, __) => SizedBox(height: 10.h),
            itemBuilder: (_, i) {
              final opt = options[i];
              final isSelected = selected.contains(opt);
              return _OptionTile(
                label: opt,
                isSelected: isSelected,
                onTap: () => onToggle(opt),
              );
            },
          ),
        ),

        // Next button
        _NextButton(onTap: onNext, onSkip: onSkip),
      ],
    );
  }
}

Color get _choiceForeground =>
    TenantBrandService.to.activeBrand?.theme.textOnGradient ?? Colors.white;

class _OptionTile extends StatelessWidget {
  final String label;
  final bool isSelected;
  final VoidCallback onTap;

  const _OptionTile({
    required this.label,
    required this.isSelected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: isSelected,
      label: label,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          width: double.infinity,
          padding: EdgeInsets.symmetric(vertical: 14.h, horizontal: 20.w),
          constraints: const BoxConstraints(minHeight: 48),
          decoration: isSelected
              ? P2PAccentPill.decoration(radius: 16.r)
              : P2PGlass.choice(context, 16.r),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  label,
                  style: TextStyle(
                    fontSize: 13.sp,
                    fontWeight: isSelected ? FontWeight.w500 : FontWeight.w400,
                    color: isSelected ? _choiceForeground : P2PColors.charcoal,
                  ),
                ),
              ),
              SizedBox(width: 10.w),
              Icon(
                isSelected ? Icons.check_circle_rounded : Icons.circle_outlined,
                size: 18.r,
                color: isSelected
                    ? _choiceForeground
                    : Color.lerp(BrandColors.of(context).primary, Colors.black, .26),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ─── Step 5: Intensity & Duration ─────────────────────────────────────────────
class _IntensityDurationStep extends StatelessWidget {
  final String intensity;
  final double duration;
  final ValueChanged<String> onIntensityChanged;
  final ValueChanged<double> onDurationChanged;
  final VoidCallback onNext;

  const _IntensityDurationStep({
    required this.intensity,
    required this.duration,
    required this.onIntensityChanged,
    required this.onDurationChanged,
    required this.onNext,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: SingleChildScrollView(
            padding: EdgeInsets.symmetric(horizontal: 20.w),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SizedBox(height: 8.h),
                Text(
                  'Workout Intensity & duration',
                  style: TextStyle(
                    fontSize: 19.sp,
                    fontWeight: FontWeight.w600,
                    color: Colors.black,
                  ),
                ),
                SizedBox(height: 6.h),
                Text(
                  'Choose a realistic session length for a complete workout',
                  style: TextStyle(fontSize: 13.sp, color: Colors.grey.shade600),
                ),
                SizedBox(height: 28.h),

                // Intensity label
                Text(
                  'Workout Intensity',
                  style: TextStyle(fontSize: 15.sp, fontWeight: FontWeight.w600),
                ),
                SizedBox(height: 14.h),

                // Intensity selector
                Row(
                  children: ['Easy', 'Medium', 'Hard'].map((level) {
                    final isSelected = intensity == level;
                    return Expanded(
                      child: Padding(
                        padding: EdgeInsets.only(right: level == 'Hard' ? 0 : 10.w),
                        child: GestureDetector(
                          onTap: () => onIntensityChanged(level),
                          child: AnimatedContainer(
                            duration: const Duration(milliseconds: 180),
                            padding: EdgeInsets.symmetric(vertical: 14.h),
                            decoration: isSelected
                                ? P2PAccentPill.decoration(radius: 14.r)
                                : P2PGlass.choice(context, 14.r),
                            child: Column(
                              children: [
                                Icon(
                                  level == 'Easy'
                                      ? Icons.directions_walk
                                      : level == 'Medium'
                                      ? Icons.directions_run
                                      : Icons.fitness_center,
                                  color: isSelected ? _choiceForeground : Colors.black54,
                                  size: 24.sp,
                                ),
                                SizedBox(height: 6.h),
                                Text(
                                  level,
                                  style: TextStyle(
                                    fontSize: 13.sp,
                                    fontWeight: FontWeight.w500,
                                    color: isSelected ? _choiceForeground : Colors.black87,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),

                SizedBox(height: 32.h),

                // Duration label
                Text(
                  'Workout Duration',
                  style: TextStyle(fontSize: 15.sp, fontWeight: FontWeight.w600),
                ),
                SizedBox(height: 20.h),

                // Duration display
                Center(
                  child: RichText(
                    text: TextSpan(
                      children: [
                        TextSpan(
                          text: '${duration.toInt()}',
                          style: TextStyle(
                            fontSize: 42.sp,
                            fontWeight: FontWeight.w600,
                            color: Colors.black,
                          ),
                        ),
                        TextSpan(
                          text: ' min',
                          style: TextStyle(
                            fontSize: 14.sp,
                            color: Colors.grey,
                            fontWeight: FontWeight.w400,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                SizedBox(height: 8.h),

                // Slider
                SliderTheme(
                  data: SliderThemeData(
                    trackHeight: 3.h,
                    activeTrackColor: BrandColors.of(context).primary,
                    inactiveTrackColor: Colors.black12,
                    thumbColor: BrandColors.of(context).primary,
                    thumbShape: RoundSliderThumbShape(enabledThumbRadius: 6.r),
                    overlayShape: RoundSliderOverlayShape(overlayRadius: 14.r),
                    tickMarkShape: RoundSliderTickMarkShape(tickMarkRadius: 2.r),
                    activeTickMarkColor: BrandColors.of(context).primary,
                    inactiveTickMarkColor: Colors.black26,
                  ),
                  child: Slider(
                    value: duration,
                    min: 20,
                    max: 90,
                    divisions: 14,
                    onChanged: onDurationChanged,
                  ),
                ),
              ],
            ),
          ),
        ),

        _NextButton(onTap: onNext),
      ],
    );
  }
}

// ─── Step 6: Generate split recommendations ──────────────────────────────────
class _SplitLoadingStep extends StatefulWidget {
  final Map<String, dynamic> payload;
  final String? existingWorkoutId;
  final ValueChanged<String> onWorkoutCreated;
  final VoidCallback onEdit;
  final ValueChanged<bool> onLoadingChanged;
  final void Function(String workoutId, List<Map<String, dynamic>> options)
      onLoaded;

  const _SplitLoadingStep({
    required this.payload,
    required this.existingWorkoutId,
    required this.onWorkoutCreated,
    required this.onEdit,
    required this.onLoadingChanged,
    required this.onLoaded,
  });

  @override
  State<_SplitLoadingStep> createState() => _SplitLoadingStepState();
}

class _SplitLoadingStepState extends State<_SplitLoadingStep> {
  bool _hasCompleted = false;
  bool _isLoading = true;
  bool _requestInFlight = false;
  String? _error;
  String? _workoutId;

  static const _phases = [
    'Analyzing your goals…',
    'Comparing weekly split strategies…',
    'Balancing training and recovery…',
    'Calibrating intensity & duration…',
    'Preparing three recommendations…',
    'Almost ready…',
  ];
  int _phaseIndex = 0;
  Timer? _phaseTimer;

  @override
  void initState() {
    super.initState();
    _phaseTimer = Timer.periodic(const Duration(milliseconds: 1400), (_) {
      if (mounted && _phaseIndex < _phases.length - 1) {
        setState(() => _phaseIndex++);
      }
    });
    _workoutId = widget.existingWorkoutId;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _generateSplits();
    });
  }

  Future<void> _generateSplits() async {
    if (_requestInFlight || _hasCompleted) return;
    final traceId = _newWorkoutTraceId('splits');
    _requestInFlight = true;
    widget.onLoadingChanged(true);
    if (_isLoading == false) {
      setState(() {
        _isLoading = true;
        _error = null;
      });
    }
    try {
      if (_workoutId == null) {
        _logWorkoutHandoff(traceId, 'request_sent', {
          'stage': 'create',
          'uri': ApiUrls.workoutCreate,
        });
        final createRes = await ApiClient.postData(
          ApiUrls.workoutCreate,
          widget.payload,
          traceId: traceId,
        ).timeout(const Duration(seconds: 20));
        _logWorkoutHandoff(traceId, 'response_received', {
          'stage': 'create',
          'statusCode': createRes.statusCode,
          'bodyType': createRes.body.runtimeType.toString(),
        });
        if (createRes.statusCode == null ||
            createRes.statusCode! < 200 ||
            createRes.statusCode! >= 300) {
          throw _responseFailure(
            createRes,
            'create_request_failed',
            "We couldn't save your workout preferences. Please try again.",
          );
        }
        final createData = _asStringMap(_asStringMap(createRes.body)?['data']);
        final createdId = createData?['_id'] ?? createData?['id'];
        if (createdId == null || createdId.toString().trim().isEmpty) {
          throw const _WorkoutGenerationFailure(
            'create_response_missing_id',
            'The workout service returned an incomplete response. Please try again.',
          );
        }
        _workoutId = createdId.toString();
        widget.onWorkoutCreated(_workoutId!);
        _logWorkoutHandoff(traceId, 'state_set', {
          'stage': 'create',
          'workoutId': _workoutId,
        });
      }

      _logWorkoutHandoff(traceId, 'request_sent', {
        'stage': 'splits',
        'workoutId': _workoutId,
        'uri': ApiUrls.workoutSplits(_workoutId!),
      });
      final splitRes = await ApiClient.postData(
        ApiUrls.workoutSplits(_workoutId!),
        {if (widget.payload['trainerId'] != null) 'trainerId': widget.payload['trainerId']},
        traceId: traceId,
      ).timeout(const Duration(seconds: 45));
      _logWorkoutHandoff(traceId, 'response_received', {
        'stage': 'splits',
        'statusCode': splitRes.statusCode,
        'bodyType': splitRes.body.runtimeType.toString(),
      });
      if (splitRes.statusCode != 200) {
        throw _responseFailure(
          splitRes,
          'split_request_failed',
          "We couldn't generate workout splits. Please try again.",
        );
      }
      final splitData = _asStringMap(_asStringMap(splitRes.body)?['data']);
      final rawOptions = splitData?['splitOptions'];
      final options = rawOptions is List
          ? rawOptions.whereType<Map>().map((option) {
              final normalized = Map<String, dynamic>.from(option);
              final primaryId = normalized['id']?.toString().trim() ?? '';
              final fallbackId = normalized['_id']?.toString().trim() ?? '';
              final id = primaryId.isNotEmpty ? primaryId : fallbackId;
              if (id.isNotEmpty) normalized['id'] = id;
              return normalized;
            }).toList()
          : <Map<String, dynamic>>[];
      final optionsAreComplete = options.length == 3 &&
          options.every((option) {
            final id = option['id']?.toString().trim() ?? '';
            final schedule = option['weeklySchedule'];
            return id.isNotEmpty && schedule is List && schedule.isNotEmpty;
          });
      if (!optionsAreComplete) {
        throw const _WorkoutGenerationFailure(
          'split_response_incomplete',
          'The workout service returned incomplete split options. Please try again.',
        );
      }
      _logWorkoutHandoff(traceId, 'response_validated', {
        'stage': 'splits',
        'optionCount': options.length,
      });
      if (!mounted || _hasCompleted) return;
      widget.onLoadingChanged(false);
      _hasCompleted = true;
      widget.onLoaded(_workoutId!, options);
      _logWorkoutHandoff(traceId, 'state_set', {
        'stage': 'splits',
        'optionCount': options.length,
      });
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _logWorkoutHandoff(traceId, 'render_completed', {
          'stage': 'split_selection',
          'optionCount': options.length,
        });
      });
    } catch (error) {
      _logWorkoutHandoff(traceId, 'failure', {
        'stage': 'splits',
        'reason': error.toString(),
      });
      if (!mounted) return;
      widget.onLoadingChanged(false);
      setState(() {
        _isLoading = false;
        final message = error is TimeoutException
            ? 'The workout service did not respond in time. Check your connection and tap Retry.'
            : error is _WorkoutGenerationFailure
                ? error.userMessage
                : "We couldn't complete your workout yet. Please try again.";
        _error = '$message\nReference: $traceId';
      });
    } finally {
      _requestInFlight = false;
    }
  }

  @override
  void dispose() {
    _phaseTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!_isLoading && _error != null) {
      return _GenerationError(message: _error!, onRetry: _generateSplits, onEdit: widget.onEdit, editLabel: 'Edit preferences');
    }
    final progress =
        (0.22 + (_phaseIndex * 0.14)).clamp(0.22, 0.94).toDouble();
    return _GenerationProgressView(
      headline: 'Building your recommended workout splits',
      currentPhase: _phases[_phaseIndex],
      progress: progress,
      steps: [
        _GenerationStepData(
          title: 'Reading your goals',
          detail: 'Focus, equipment, intensity, and time',
          complete: _phaseIndex >= 1,
          progress: _phaseIndex >= 1 ? 1 : progress,
        ),
        _GenerationStepData(
          title: 'Comparing split strategies',
          detail: 'Balancing training frequency and recovery',
          complete: _phaseIndex >= 3,
          progress: _phaseIndex >= 3 ? 1 : progress,
        ),
        _GenerationStepData(
          title: 'Building three recommendations',
          detail: 'Preparing distinct options for you to choose',
          complete: false,
          progress: progress,
        ),
      ],
      onHeroTap: () {
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(
            const SnackBar(
              content: Text('Your workout split is already being generated.'),
              duration: Duration(seconds: 2),
            ),
          );
      },
    );
  }
}

// ─── Step 7: Choose one of the generated splits ──────────────────────────────
String _splitText(Object? raw) {
  final text = (raw ?? '').toString().replaceAll(RegExp(r'[_\s]+'), ' ').trim();
  return text.isEmpty ? '' : text[0].toUpperCase() + text.substring(1);
}

class _SplitSelectionStep extends StatelessWidget {
  final List<Map<String, dynamic>> options;
  final String? selectedSplitId;
  final ValueChanged<String> onSelected;
  final VoidCallback onNext;

  const _SplitSelectionStep({
    required this.options,
    required this.selectedSplitId,
    required this.onSelected,
    required this.onNext,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: EdgeInsets.fromLTRB(16.w, 8.h, 16.w, 16.h),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Choose Your Workout Split',
                style: TextStyle(
                  fontSize: 19.sp,
                  letterSpacing: -.55,
                  fontWeight: FontWeight.w600,
                  color: Colors.black,
                ),
              ),
              SizedBox(height: 6.h),
              Text(
                'Each option was built from your goals, equipment, intensity, and session length.',
                style: TextStyle(
                  fontSize: 13.sp,
                  height: 1.4,
                  fontWeight: FontWeight.w400,
                  color: Colors.grey.shade700,
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: ListView.separated(
            padding: EdgeInsets.fromLTRB(16.w, 6, 16.w, 14),
            itemCount: options.length,
            separatorBuilder: (_, __) => SizedBox(height: 12.h),
            itemBuilder: (_, index) {
              final option = options[index];
              final id = option['id'].toString();
              final selected = selectedSplitId == id;
              final title = _splitText(option['name'] ?? 'Workout Split');
              final schedule = option['weeklySchedule'] is List
                  ? (option['weeklySchedule'] as List)
                        .map(_splitText)
                        .where((day) => day.isNotEmpty)
                        .join(' • ')
                  : '';
              return Semantics(
                button: true,
                selected: selected,
                label: '$title. $schedule',
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => onSelected(id),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 180),
                    padding: EdgeInsets.all(14.w),
                    decoration: P2PGlass.resultCard(context, 18.r, selected: selected),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                title,
                                style: TextStyle(
                                  fontSize: 16.sp,
                                  letterSpacing: -.3,
                                  fontWeight: FontWeight.w600,
                                  color: Colors.black,
                                ),
                              ),
                            ),
                            Icon(
                              selected
                                  ? Icons.radio_button_checked
                                  : Icons.radio_button_off,
                              color: selected
                                  ? BrandColors.of(context).primary
                                  : Colors.grey.shade400,
                            ),
                          ],
                        ),
                        SizedBox(height: 8.h),
                        Text(
                          schedule,
                          style: TextStyle(
                            fontSize: 12.sp,
                            color: BrandColors.of(context).primary,
                            fontWeight: FontWeight.w600,
                            height: 1.4,
                          ),
                        ),
                        SizedBox(height: 8.h),
                        Text(
                          _splitText(option['reason'] ?? ''),
                          style: TextStyle(
                            fontSize: 13.sp,
                            color: Colors.grey.shade700,
                            height: 1.4,
                          ),
                        ),
                        SizedBox(height: 10.h),
                        Wrap(
                          spacing: 8.w,
                          runSpacing: 6.h,
                          children: [
                            _SplitChip(
                              Icons.schedule_rounded,
                              '${option['estimatedSessionMinutes'] ?? 30} min',
                            ),
                            _SplitChip(
                              Icons.signal_cellular_alt_rounded,
                              _splitText(option['difficulty'] ?? 'Beginner'),
                            ),
                            _SplitChip(
                              Icons.calendar_today_outlined,
                              '${option['daysPerWeek'] ?? schedule.split('•').length} days',
                            ),
                          ],
                        ),
                        SizedBox(height: 8.h),
                        Text(
                          _splitText(option['recoveryRequirement'] ?? ''),
                          style: TextStyle(
                            fontSize: 12.sp,
                            color: Colors.grey.shade700,
                            height: 1.35,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        ),
        Padding(
          padding: EdgeInsets.fromLTRB(16.w, 12.h, 16.w, 20.h),
          child: SizedBox(
            width: double.infinity,
            height: 52,
            child: ElevatedButton(
              onPressed: selectedSplitId == null ? null : onNext,
              style:
                  ElevatedButton.styleFrom(
                    backgroundColor: BrandColors.of(context).primary,
                    disabledBackgroundColor: Colors.grey.shade300,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(999.r),
                    ),
                  ).copyWith(
                    backgroundBuilder: !P2PAccentPill.appliesToCurrentBrand
                        ? null
                        : (context, states, child) =>
                              states.contains(WidgetState.disabled)
                              ? child ?? const SizedBox.shrink()
                              : DecoratedBox(
                                  decoration: P2PAccentPill.decoration(
                                    radius: 999.r,
                                  ),
                                  child: child ?? const SizedBox.shrink(),
                                ),
                  ),
              child: Text(
                'Build This Program',
                style: TextStyle(fontSize: 15.sp, fontWeight: FontWeight.w600),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _SplitChip extends StatelessWidget {
  final String label;

  final IconData icon;
  const _SplitChip(this.icon, this.label);

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 6.h),
      decoration: BoxDecoration(
        color: BrandColors.of(context).soft,
        borderRadius: BorderRadius.circular(12.r),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: BrandColors.of(context).dark),
          const SizedBox(width: 4),
          Flexible(
            child: Text(
              label,
              style: TextStyle(
                color: BrandColors.of(context).dark,
                fontSize: 11.sp,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// ─── Step 8: Generate the selected complete program ──────────────────────────

class _ProgramLoadingStep extends StatefulWidget {
  final String? trainerId;
  final String workoutId;
  final String selectedSplitId;
  final VoidCallback onEdit;
  final ValueChanged<bool> onLoadingChanged;

  const _ProgramLoadingStep({
    this.trainerId,
    required this.workoutId,
    required this.selectedSplitId,
    required this.onEdit,
    required this.onLoadingChanged,
  });

  @override
  State<_ProgramLoadingStep> createState() => _ProgramLoadingStepState();
}

class _ProgramLoadingStepState extends State<_ProgramLoadingStep> {
  Timer? _phaseTimer;
  int _phaseIndex = 0;
  bool _isLoading = true;
  bool _hasNavigated = false;
  bool _requestInFlight = false;
  String? _error;

  static const _phases = [
    'Programming each training day…',
    'Selecting approved exercises…',
    'Checking exercise order and volume…',
    'Balancing training and recovery…',
    'Validating your complete program…',
  ];

  @override
  void initState() {
    super.initState();
    _phaseTimer = Timer.periodic(const Duration(milliseconds: 1400), (_) {
      if (mounted && _phaseIndex < _phases.length - 1) {
        setState(() => _phaseIndex++);
      }
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _generateProgram();
    });
  }

  Future<void> _generateProgram() async {
    if (_requestInFlight || _hasNavigated) return;
    final traceId = _newWorkoutTraceId('program');
    _requestInFlight = true;
    widget.onLoadingChanged(true);
    if (!_isLoading) {
      setState(() {
        _isLoading = true;
        _phaseIndex = 0;
        _error = null;
      });
    }
    try {
      _logWorkoutHandoff(traceId, 'request_sent', {
        'stage': 'program',
        'workoutId': widget.workoutId,
        'selectedSplitId': widget.selectedSplitId,
        'uri': ApiUrls.workoutProgram(widget.workoutId),
      });
      final response = await ApiClient.postData(
        ApiUrls.workoutProgram(widget.workoutId),
        {
          'selectedSplitId': widget.selectedSplitId,
          if (widget.trainerId != null) 'trainerId': widget.trainerId,
        },
        traceId: traceId,
      );
      _logWorkoutHandoff(traceId, 'response_received', {
        'stage': 'program',
        'statusCode': response.statusCode,
        'bodyType': response.body.runtimeType.toString(),
      });
      if (!mounted) return;
      final status = response.statusCode ?? 0;
      var data = status == 200 ? _asStringMap(_asStringMap(response.body)?['data']) : null;
      if (status == 0 || status == 408 || status == 409 || status >= 500 ||
          (status == 200 && (data?['program'] is! Map || data?['aiPlan'] is! Map))) {
        // A lost response can arrive after the server has committed the plan.
        // Only recover the same workout and selected split. Never repeat the POST here.
        try {
          final lookup = await ApiClient.getData(ApiUrls.workoutById(widget.workoutId))
              .timeout(const Duration(seconds: 8));
          if (!mounted) return;
          final saved = _asStringMap(_asStringMap(lookup.body)?['data']);
          if (lookup.statusCode == 200 && saved != null &&
              saved['_id']?.toString() == widget.workoutId &&
              _asStringMap(saved['selectedSplit'])?['id'] == widget.selectedSplitId &&
              saved['weeklyProgram'] is Map && saved['aiPlan'] is Map) {
            data = {
              'workoutId': widget.workoutId,
              'selectedSplit': saved['selectedSplit'],
              'program': saved['weeklyProgram'],
              'aiPlan': saved['aiPlan'],
            };
          }
        } catch (_) {
          if (!mounted) return;
          _logWorkoutHandoff(traceId, 'recovery_unavailable');
        }
      }
      if (status != 200 && data == null) {
        throw _responseFailure(response, 'program_request_failed',
          'We couldn’t load your program. Try again or choose a different split.');
      }
      final program = _asStringMap(data?['program']);
      final workouts = program?['workouts'];
      final hasCompleteWorkouts = workouts is List &&
          workouts.isNotEmpty &&
          workouts.whereType<Map>().length == workouts.length &&
          workouts.whereType<Map>().every((day) {
            final exercises = day['exercises'];
            return exercises is List && exercises.isNotEmpty;
          });
      if (data == null ||
          program == null ||
          data['aiPlan'] is! Map ||
          !hasCompleteWorkouts) {
        throw const _WorkoutGenerationFailure(
          'program_response_incomplete',
          'The workout service returned an empty or incomplete program. Please try again.',
        );
      }
      _logWorkoutHandoff(traceId, 'response_validated', {
        'stage': 'program',
        'workoutCount': workouts.length,
      });
      if (!mounted || _hasNavigated) return;
      widget.onLoadingChanged(false);
      _hasNavigated = true;
      final resultData = Map<String, dynamic>.from(data)
        ..['_workoutTraceId'] = traceId;
      if (widget.trainerId != null) resultData['trainerId'] = widget.trainerId;
      _logWorkoutHandoff(traceId, 'state_set', {
        'stage': 'program',
        'workoutCount': workouts.length,
      });
      Get.offNamed(
        AppRoute.aiPlanResult,
        arguments: resultData,
      );
    } catch (error) {
      _logWorkoutHandoff(traceId, 'failure', {
        'stage': 'program',
        'reason': error.toString(),
      });
      if (!mounted) return;
      widget.onLoadingChanged(false);
      setState(() {
        _isLoading = false;
        final message = error is TimeoutException
            ? 'The workout service did not respond in time. Check your connection and tap Retry.'
            : error is _WorkoutGenerationFailure
                ? error.userMessage
                : "We couldn't complete your workout yet. Please try again.";
        _error = '$message\nReference: $traceId';
      });
    } finally {
      _requestInFlight = false;
    }
  }

  @override
  void dispose() {
    _phaseTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!_isLoading && _error != null) {
      return _GenerationError(message: _error!, onRetry: _generateProgram, onEdit: widget.onEdit, editLabel: 'Choose another split');
    }
    final progress =
        (0.24 + (_phaseIndex * 0.17)).clamp(0.24, 0.94).toDouble();
    return _GenerationProgressView(
      headline: 'Building your personalized workout',
      currentPhase: _phases[_phaseIndex],
      progress: progress,
      steps: [
        _GenerationStepData(
          title: 'Reading your selected split',
          detail: 'Confirming schedule, duration, and intensity',
          complete: _phaseIndex >= 1,
          progress: _phaseIndex >= 1 ? 1 : progress,
        ),
        _GenerationStepData(
          title: 'Selecting approved exercises',
          detail: 'Matching movements to your goals and equipment',
          complete: _phaseIndex >= 3,
          progress: _phaseIndex >= 3 ? 1 : progress,
        ),
        _GenerationStepData(
          title: 'Validating your complete program',
          detail: 'Checking every training day before delivery',
          complete: false,
          progress: progress,
        ),
      ],
      onHeroTap: () {
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(
            const SnackBar(
              content: Text('Your personalized program is being built.'),
              duration: Duration(seconds: 2),
            ),
          );
      },
    );
  }
}

class _GenerationStepData {
  final String title;
  final String detail;
  final bool complete;
  final double progress;

  const _GenerationStepData({
    required this.title,
    required this.detail,
    required this.complete,
    required this.progress,
  });
}

class _GenerationProgressView extends StatelessWidget {

  static const _green = Color(0xFF35B968);
  static const _teal = Color(0xFF21B7C5);

  final String headline;
  final String currentPhase;
  final double progress;
  final List<_GenerationStepData> steps;
  final VoidCallback onHeroTap;

  const _GenerationProgressView({
    required this.headline,
    required this.currentPhase,
    required this.progress,
    required this.steps,
    required this.onHeroTap,
  });

  @override
  Widget build(BuildContext context) {
    final percentage = (progress * 100).round();
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(20.w, 8.h, 20.w, 28.h),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Semantics(
            button: true,
            label: 'Workout split generation is in progress',
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: onHeroTap,
              child: Container(
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(22.r),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withOpacity(0.08),
                      blurRadius: 20,
                      offset: const Offset(0, 8),
                    ),
                  ],
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(22.r),
                  child: Stack(
                    alignment: Alignment.bottomCenter,
                    children: [
                      AspectRatio(
                        aspectRatio: 1.9,
                        child: Image.asset(
                          'assets/images/generate_workout_split.png',
                          fit: BoxFit.cover,
                        ),
                      ),
                      Container(
                        width: double.infinity,
                        padding: EdgeInsets.fromLTRB(14.w, 18.h, 14.w, 12.h),
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [
                              Colors.transparent,
                              Colors.black.withOpacity(0.50),
                            ],
                          ),
                        ),
                        child: Row(
                          children: [
                            SizedBox(
                              width: 16.w,
                              height: 16.w,
                              child: const CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            ),
                            SizedBox(width: 8.w),
                            Expanded(
                              child: Text(
                                headline,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 12.sp,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          SizedBox(height: 22.h),
          for (var index = 0; index < steps.length; index++) ...[
            _GenerationStatusCard(
              number: index + 1,
              data: steps[index],
              accent: index == steps.length - 1 ? BrandColors.of(context).primary : _green,
            ),
            if (index < steps.length - 1) SizedBox(height: 12.h),
          ],
          SizedBox(height: 20.h),
          Row(
            children: [
              Expanded(
                child: AnimatedSwitcher(
                  duration: const Duration(milliseconds: 250),
                  child: Text(
                    currentPhase,
                    key: ValueKey(currentPhase),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: const Color(0xFF6D6D6D),
                      fontSize: 12.sp,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
              ),
              Text(
                '$percentage%',
                style: TextStyle(
                  color: BrandColors.of(context).primary,
                  fontSize: 13.sp,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          SizedBox(height: 8.h),
          ClipRRect(
            borderRadius: BorderRadius.circular(8.r),
            child: LinearProgressIndicator(
              value: progress,
              minHeight: 6.h,
              backgroundColor: const Color(0xFFE4E4E4),
              valueColor: AlwaysStoppedAnimation<Color>(BrandColors.of(context).primary),
            ),
          ),
          SizedBox(height: 10.h),
          Row(
            children: [
              Icon(Icons.auto_awesome, color: _teal, size: 14.sp),
              SizedBox(width: 6.w),
              Expanded(
                child: Text(
                  'Your preferences are saved and your program is being validated.',
                  style: TextStyle(
                    color: const Color(0xFF858585),
                    fontSize: 10.sp,
                    height: 1.35,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _GenerationStatusCard extends StatelessWidget {
  final int number;
  final _GenerationStepData data;
  final Color accent;

  const _GenerationStatusCard({
    required this.number,
    required this.data,
    required this.accent,
  });

  @override
  Widget build(BuildContext context) {
    final statusColor =
        data.complete ? const Color(0xFF28A95D) : BrandColors.of(context).primary;
    return Container(
      padding: EdgeInsets.all(14.w),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18.r),
        border: Border.all(
          color: data.complete
              ? const Color(0xFFE7E7E7)
              : BrandColors.of(context).light,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.05),
            blurRadius: 12,
            offset: const Offset(0, 5),
          ),
        ],
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 36.w,
            height: 36.w,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: accent.withOpacity(0.11),
              shape: BoxShape.circle,
            ),
            child: data.complete
                ? Icon(Icons.check_rounded, color: accent, size: 20.sp)
                : Text(
                    '$number',
                    style: TextStyle(
                      color: accent,
                      fontSize: 12.sp,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
          ),
          SizedBox(width: 12.w),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(
                        data.title,
                        style: TextStyle(
                          color: const Color(0xFF202020),
                          fontSize: 13.sp,
                          fontWeight: FontWeight.w600,
                          height: 1.2,
                        ),
                      ),
                    ),
                    SizedBox(width: 8.w),
                    Text(
                      data.complete ? 'Complete' : 'In progress',
                      style: TextStyle(
                        color: statusColor,
                        fontSize: 10.sp,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
                SizedBox(height: 3.h),
                Text(
                  data.detail,
                  style: TextStyle(
                    color: const Color(0xFF878787),
                    fontSize: 10.sp,
                    height: 1.3,
                  ),
                ),
                SizedBox(height: 10.h),
                ClipRRect(
                  borderRadius: BorderRadius.circular(6.r),
                  child: LinearProgressIndicator(
                    value: data.progress.clamp(0, 1).toDouble(),
                    minHeight: 4.h,
                    backgroundColor: const Color(0xFFE6E6E6),
                    valueColor: AlwaysStoppedAnimation<Color>(statusColor),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _GenerationError extends StatelessWidget {
  final String message;
  final VoidCallback onRetry;

  final VoidCallback onEdit;
  final String editLabel;
  const _GenerationError({required this.message, required this.onRetry,
    required this.onEdit, required this.editLabel});

  @override
  Widget build(BuildContext context) {
    final parts = message.split('\nReference: ');
    return Center(
      child: SingleChildScrollView(
        padding: EdgeInsets.all(24.w),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.refresh_rounded, size: 46.sp, color: BrandColors.of(context).primary),
            SizedBox(height: 16.h),
            Text(
              parts.first,
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 14.sp, fontWeight: FontWeight.w400, color: Colors.black87, height: 1.45),
            ),
            SizedBox(height: 20.h),
            SizedBox(
              width: double.infinity,
              height: 50.h,
              child: ElevatedButton(
                onPressed: onRetry,
                style: ElevatedButton.styleFrom(
                  backgroundColor: BrandColors.of(context).primary,
                  foregroundColor: Colors.white,
                  elevation: 0,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14.r),
                  ),
                ),
                child: Text(
                  'Try Again',
                  style: TextStyle(fontSize: 15.sp, fontWeight: FontWeight.w600),
                ),
              ),
            ),
            TextButton(onPressed: onEdit, child: Text(editLabel)),
            if (parts.length > 1)
              SelectableText('Reference: ${parts.last}', textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 11, color: Colors.black54,
                  fontWeight: FontWeight.w400)),
          ],
        ),
      ),
    );
  }
}

// ─── Shared Next Button ───────────────────────────────────────────────────────
class _NextButton extends StatelessWidget {
  final VoidCallback onTap;
  final VoidCallback? onSkip;

  const _NextButton({required this.onTap, this.onSkip});

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(20.w, 12.h, 20.w, 20.h),
    child: TenantFlowActions(onNext: onTap, onSkip: onSkip),
  );
}
