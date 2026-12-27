class WorkoutPlanStepModel {
  int? order;
  String? instruction;
  String? tip;
  String? duration;

  WorkoutPlanStepModel({
    this.order,
    this.instruction,
    this.tip,
    this.duration,
  });

  factory WorkoutPlanStepModel.fromJson(Map<String, dynamic> json) {
    return WorkoutPlanStepModel(
      order: json['order'] is int ? json['order'] as int : int.tryParse('${json['order']}'),
      instruction: json['instruction']?.toString(),
      tip: json['tip']?.toString(),
      duration: json['duration']?.toString(),
    );
  }
}

class WorkoutExerciseStepModel {
  int? order;
  String? instruction;
  String? tip;
  String? duration;

  WorkoutExerciseStepModel({
    this.order,
    this.instruction,
    this.tip,
    this.duration,
  });

  factory WorkoutExerciseStepModel.fromJson(Map<String, dynamic> json) {
    return WorkoutExerciseStepModel(
      order: json['order'] is int ? json['order'] as int : int.tryParse('${json['order']}'),
      instruction: json['instruction']?.toString(),
      tip: json['tip']?.toString(),
      duration: json['duration']?.toString(),
    );
  }
}

class WorkoutExerciseModel {
  String? id;
  String? exerciseId;
  String? blockId;
  String? blockName;
  String? exerciseName;
  String? suggestedVideo;
  String? muscleGroup;
  int? sets;
  String? reps;
  String? restTime;
  String? rpe;
  List<WorkoutExerciseStepModel>? steps;
  Map<String, String>? substitutions;
  int? order;
  bool? isCompleted;
  int? completedSets;
  String? actualWeight;
  int? actualRpe;

  WorkoutExerciseModel({
    this.id,
    this.exerciseId,
    this.blockId,
    this.blockName,
    this.exerciseName,
    this.suggestedVideo,
    this.muscleGroup,
    this.sets,
    this.reps,
    this.restTime,
    this.rpe,
    this.steps,
    this.substitutions,
    this.order,
    this.isCompleted,
    this.completedSets,
    this.actualWeight,
    this.actualRpe,
  });

  factory WorkoutExerciseModel.fromJson(Map<String, dynamic> json) {
    return WorkoutExerciseModel(
      id: json['_id']?.toString(),
      exerciseId: json['exerciseId']?.toString(),
      blockId: json['blockId']?.toString(),
      blockName: json['blockName']?.toString(),
      exerciseName: json['exerciseName']?.toString(),
      suggestedVideo: json['suggestedVideo']?.toString(),
      muscleGroup: json['muscleGroup']?.toString(),
      sets: json['sets'] is int ? json['sets'] as int : int.tryParse('${json['sets']}'),
      reps: json['reps']?.toString(),
      restTime: json['restTime']?.toString(),
      rpe: json['rpe']?.toString(),
      steps: json['steps'] is List
          ? (json['steps'] as List)
              .map((item) => WorkoutExerciseStepModel.fromJson(
                    Map<String, dynamic>.from(item as Map),
                  ))
              .toList()
          : null,
      substitutions: json['substitutions'] is Map
          ? (json['substitutions'] as Map).map(
              (key, value) => MapEntry(key.toString(), value.toString()),
            )
          : null,
      order: json['order'] is int ? json['order'] as int : int.tryParse('${json['order']}'),
      isCompleted: json['isCompleted'] as bool?,
      completedSets: json['completedSets'] is int
          ? json['completedSets'] as int
          : int.tryParse('${json['completedSets']}'),
      actualWeight: json['actualWeight']?.toString(),
      actualRpe: json['actualRpe'] is int
          ? json['actualRpe'] as int
          : int.tryParse('${json['actualRpe']}'),
    );
  }
}

class WorkoutAiPlanModel {
  String? coachNote;
  List<String>? thisWeekFocus;
  String? nutritionTip;
  List<WorkoutPlanStepModel>? warmUp;
  List<WorkoutExerciseModel>? mainWork;
  List<WorkoutExerciseModel>? accessories;
  List<WorkoutExerciseModel>? finisher;
  List<WorkoutPlanStepModel>? coolDown;
  int? estimatedDurationMinutes;
  String? cardioGuidance;
  String? suggestedVideo;
  String? checkInQuestion;
  String? generatedAt;
  String? trainerPersona;
  String? trainerSpecialty;

  WorkoutAiPlanModel({
    this.coachNote,
    this.thisWeekFocus,
    this.nutritionTip,
    this.warmUp,
    this.mainWork,
    this.accessories,
    this.finisher,
    this.coolDown,
    this.estimatedDurationMinutes,
    this.cardioGuidance,
    this.suggestedVideo,
    this.checkInQuestion,
    this.generatedAt,
    this.trainerPersona,
    this.trainerSpecialty,
  });

  factory WorkoutAiPlanModel.fromJson(Map<String, dynamic> json) {
    return WorkoutAiPlanModel(
      coachNote: json['coachNote']?.toString(),
      thisWeekFocus: json['thisWeekFocus'] is List
          ? List<String>.from(json['thisWeekFocus'] as List)
          : null,
      nutritionTip: json['nutritionTip']?.toString(),
      warmUp: _parsePlanSteps(json['warmUp']),
      mainWork: _parseExercises(json['mainWork']),
      accessories: _parseExercises(json['accessories']),
      finisher: _parseExercises(json['finisher']),
      coolDown: _parsePlanSteps(json['coolDown']),
      estimatedDurationMinutes: json['estimatedDurationMinutes'] is int
          ? json['estimatedDurationMinutes'] as int
          : int.tryParse('${json['estimatedDurationMinutes']}'),
      cardioGuidance: json['cardioGuidance']?.toString(),
      suggestedVideo: json['suggestedVideo']?.toString(),
      checkInQuestion: json['checkInQuestion']?.toString(),
      generatedAt: json['generatedAt']?.toString(),
      trainerPersona: json['trainerPersona']?.toString(),
      trainerSpecialty: json['trainerSpecialty']?.toString(),
    );
  }

  static List<WorkoutPlanStepModel>? _parsePlanSteps(dynamic value) {
    if (value is! List) return null;
    return value
        .map((item) => WorkoutPlanStepModel.fromJson(
              Map<String, dynamic>.from(item as Map),
            ))
        .toList();
  }

  static List<WorkoutExerciseModel>? _parseExercises(dynamic value) {
    if (value is! List) return null;
    return value
        .map((item) => WorkoutExerciseModel.fromJson(
              Map<String, dynamic>.from(item as Map),
            ))
        .toList();
  }
}

class WorkoutModel {
  String? id;
  String? userId;
  List<WorkoutAssignedClient> assignedClients;
  List<String>? goal;
  List<String>? focusArea;
  List<String>? workoutEnvironment;
  List<String>? equipmentAvailability;
  List<String>? workoutIntensity;
  int? duration;
  String? date;
  String? trainerId;
  String? trainerName;
  WorkoutAiPlanModel? aiPlan;
  String? status;
  String? createdAt;
  String? updatedAt;
  String? startedAt;
  String? completedAt;
  int? actualDurationMinutes;

  WorkoutModel({
    this.id,
    this.userId,
    this.assignedClients = const [],
    this.goal,
    this.focusArea,
    this.workoutEnvironment,
    this.equipmentAvailability,
    this.workoutIntensity,
    this.duration,
    this.date,
    this.trainerId,
    this.trainerName,
    this.aiPlan,
    this.status,
    this.createdAt,
    this.updatedAt,
    this.startedAt,
    this.completedAt,
    this.actualDurationMinutes,
  });

  static List<WorkoutModel> listFromResponse(dynamic responseData) {
    if (responseData is! Map) return [];

    final data = responseData['data'];
    if (data is! List) return [];

    return data
        .map(
          (item) => WorkoutModel.fromJson(
            Map<String, dynamic>.from(item as Map),
          ),
        )
        .toList();
  }

  /// Keeps the first occurrence of each server workout ID.
  /// Records without an ID remain visible because they cannot be compared
  /// safely; valid API records are deduplicated across pages.
  static List<WorkoutModel> dedupeById(
    Iterable<WorkoutModel> workouts, {
    Set<String> excludingIds = const <String>{},
  }) {
    final seen = <String>{...excludingIds};
    final unique = <WorkoutModel>[];
    for (final workout in workouts) {
      final workoutId = workout.id;
      if (workoutId == null || workoutId.isEmpty) {
        unique.add(workout);
      } else if (seen.add(workoutId)) {
        unique.add(workout);
      }
    }
    return unique;
  }

  factory WorkoutModel.fromJson(Map<String, dynamic> json) {
    final data = json['data'] is Map
        ? Map<String, dynamic>.from(json['data'] as Map)
        : json;

    final trainer = data['trainerId'];
    final rawUser = data['userId'];

    return WorkoutModel(
      id: data['_id']?.toString(),
      userId: rawUser is Map
          ? (rawUser['_id'] ?? rawUser['id'])?.toString()
          : rawUser?.toString(),
      assignedClients: WorkoutAssignedClient.listFromWorkout(data),
      goal: data['goal'] is List ? List<String>.from(data['goal'] as List) : null,
      focusArea: data['focusArea'] is List
          ? List<String>.from(data['focusArea'] as List)
          : null,
      workoutEnvironment: data['workout_environment'] is List
          ? List<String>.from(data['workout_environment'] as List)
          : null,
      equipmentAvailability: data['equipment_availablity'] is List
          ? List<String>.from(data['equipment_availablity'] as List)
          : null,
      workoutIntensity: data['workout_intensity'] is List
          ? List<String>.from(data['workout_intensity'] as List)
          : null,
      duration: data['duration'] is int
          ? data['duration'] as int
          : int.tryParse('${data['duration']}'),
      date: data['date']?.toString(),
      trainerId: trainer is Map
          ? trainer['_id']?.toString()
          : trainer?.toString(),
      trainerName: trainer is Map ? trainer['name']?.toString() : null,
      aiPlan: data['aiPlan'] is Map
          ? WorkoutAiPlanModel.fromJson(
              Map<String, dynamic>.from(data['aiPlan'] as Map),
            )
          : null,
      status: data['status']?.toString(),
      createdAt: data['createdAt']?.toString(),
      updatedAt: data['updatedAt']?.toString(),
      startedAt: data['startedAt']?.toString(),
      completedAt: data['completedAt']?.toString(),
      actualDurationMinutes: data['actualDurationMinutes'] is int
          ? data['actualDurationMinutes'] as int
          : int.tryParse('${data['actualDurationMinutes']}'),
    );
  }

  (int completed, int total) exerciseProgress(List<WorkoutExerciseModel>? exercises) {
    if (exercises == null || exercises.isEmpty) return (0, 0);

    final completedCount =
        exercises.where((exercise) => exercise.isCompleted == true).length;
    return (completedCount, exercises.length);
  }

  /// True when generation never actually produced a plan (0 main exercises)
  /// and the workout is just sitting there as a dead, stale history entry.
  /// These are the "0/0" stubs — distinct from a normal pending workout that
  /// has real exercises assigned and simply hasn't been started yet.
  bool get isEmptyGenerationStub {
    if (status != null && status != 'pending') return false;
    final mainWork = aiPlan?.mainWork;
    return mainWork == null || mainWork.isEmpty;
  }
}

/// A real client attached to a workout response. The API has returned this
/// relationship in more than one shape over time, so parsing stays tolerant
/// while still refusing to manufacture placeholder people for the UI.
class WorkoutAssignedClient {
  const WorkoutAssignedClient({
    required this.id,
    required this.name,
    this.profilePicture,
  });

  final String id;
  final String name;
  final String? profilePicture;

  String get initials {
    final parts = name
        .trim()
        .split(RegExp(r'\s+'))
        .where((part) => part.isNotEmpty)
        .take(2)
        .toList();
    if (parts.isEmpty) return '?';
    return parts.map((part) => part[0].toUpperCase()).join();
  }

  static List<WorkoutAssignedClient> listFromWorkout(
    Map<String, dynamic> data,
  ) {
    final clients = <WorkoutAssignedClient>[];
    final candidates = <dynamic>[
      data['assignedClients'],
      data['clients'],
      data['clientIds'],
      data['assignedTo'],
    ];

    for (final candidate in candidates) {
      if (candidate is! List) continue;
      for (final item in candidate.whereType<Map>()) {
        final client = _fromMap(Map<String, dynamic>.from(item));
        if (client != null) clients.add(client);
      }
    }

    // Some workout endpoints populate the single assigned user directly.
    // Only use it when it is an object with real profile data; a bare ID is
    // intentionally not rendered as a fake avatar.
    if (clients.isEmpty && data['userId'] is Map) {
      final client = _fromMap(
        Map<String, dynamic>.from(data['userId'] as Map),
      );
      if (client != null) clients.add(client);
    }

    final seen = <String>{};
    return clients.where((client) => seen.add(client.id)).toList();
  }

  static WorkoutAssignedClient? _fromMap(Map<String, dynamic> value) {
    final nestedUser = value['userId'] ?? value['client'] ?? value['member'];
    final data = nestedUser is Map
        ? Map<String, dynamic>.from(nestedUser)
        : value;
    final id = (data['_id'] ?? data['id'])?.toString().trim() ?? '';
    if (id.isEmpty) return null;

    final firstName = data['firstName']?.toString().trim() ?? '';
    final lastName = data['lastName']?.toString().trim() ?? '';
    final composedName = '$firstName $lastName'.trim();
    final name = (data['fullName'] ?? data['name'])?.toString().trim();
    final profilePicture = _safeProfilePicture(
      (data['profilePicture'] ?? data['profileImage'])?.toString(),
    );
    final resolvedName = name?.isNotEmpty == true ? name! : composedName;

    // An ID by itself cannot be represented honestly in the UI. Wait for a
    // populated client record instead of displaying an invented person.
    if (resolvedName.isEmpty && profilePicture == null) return null;

    return WorkoutAssignedClient(
      id: id,
      name: resolvedName.isEmpty ? 'Client' : resolvedName,
      profilePicture: profilePicture,
    );
  }

  static String? _safeProfilePicture(String? value) {
    final image = value?.trim() ?? '';
    if (image.isEmpty) return null;

    final normalized = image.toLowerCase();
    const stockHosts = <String>[
      'picsum.photos',
      'images.unsplash.com',
      'unsplash.com',
      'pexels.com',
      'pixabay.com',
    ];
    if (stockHosts.any(normalized.contains)) return null;
    return image;
  }
}
