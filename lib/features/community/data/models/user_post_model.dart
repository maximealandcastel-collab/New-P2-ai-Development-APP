import 'package:flutter/foundation.dart';

final communityPostRevision = ValueNotifier<int>(0);

class UserPostModel {
  final String id;
  final String userId;
  final String author;
  final String videoUrl;
  final String? caption;
  final String beforeImageUrl;
  final String afterImageUrl;
  final DateTime createdAt;

  UserPostModel({
    required this.id,
    required this.userId,
    this.author = 'Community member',
    this.videoUrl = '',
    this.caption,
    required this.beforeImageUrl,
    required this.afterImageUrl,
    required this.createdAt,
  });

  factory UserPostModel.fromJson(Map<String, dynamic> json) => UserPostModel(
        id: json['_id'] ?? '',
        userId: json['userId'] is Map
            ? json['userId']['_id']?.toString() ?? ''
            : json['userId']?.toString() ?? '',
        author: json['userId'] is Map
            ? (json['userId']['firstName'] ?? json['userId']['name'] ?? 'Community member').toString()
            : 'Community member',
        videoUrl: json['videoUrl'] ?? '',
        caption: json['caption'],
        beforeImageUrl: json['beforeImageUrl'] ?? '',
        afterImageUrl: json['afterImageUrl'] ?? '',
        createdAt: DateTime.tryParse(json['createdAt'] ?? '') ?? DateTime.now(),
      );
}
