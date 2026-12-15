import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/features/profile/data/profile_photo_upload.dart';

void main() {
  late File photo;
  setUp(() async {
    final dir = await Directory.systemTemp.createTemp('fittech-photo-');
    photo = await File('${dir.path}/avatar.jpg').writeAsBytes([1, 2, 3]);
  });
  tearDown(() => photo.parent.delete(recursive: true));

  test('profile photo sends bytes and returns the server URL', () async {
    const url = 'https://example.test/avatar.jpg';
    final result = await uploadProfilePhoto(photo.path, (
      path, {
      required file,
      required fieldName,
    }) async {
      expect(path, '/api/v1/auth/upload-profile-picture');
      expect(fieldName, 'profilePicture');
      expect(file.filename, 'avatar.jpg');
      expect(await file.finalize().expand((chunk) => chunk).toList(), [
        1,
        2,
        3,
      ]);
      return Response(
        requestOptions: RequestOptions(path: path),
        data: {
          'success': true,
          'data': {'profilePicture': url},
        },
      );
    });
    expect(result, url);
  });

  test('local paths and failed responses cannot become saved photos', () async {
    for (final body in [
      {
        'success': true,
        'data': {'profilePicture': photo.path},
      },
      {
        'success': false,
        'data': {'profilePicture': 'https://example.test/photo'},
      },
    ]) {
      await expectLater(
        uploadProfilePhoto(photo.path, (
          path, {
          required file,
          required fieldName,
        }) async {
          return Response(
            requestOptions: RequestOptions(path: path),
            data: body,
          );
        }),
        throwsFormatException,
      );
    }
  });
}
