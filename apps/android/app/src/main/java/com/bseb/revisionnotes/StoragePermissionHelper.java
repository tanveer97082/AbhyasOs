package com.bseb.revisionnotes;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

/**
 * Handles legacy Android 7–9 external storage permissions and gallery read permissions cleanly.
 * On Android 10+ (API 29+), MediaStore Downloads requires zero runtime storage permissions.
 */
public final class StoragePermissionHelper {

    public static final int REQ_STORAGE_PERMISSION = 4001;

    private StoragePermissionHelper() {
    }

    public static boolean hasLegacyStoragePermission(Activity activity) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            return true;
        }
        return ContextCompat.checkSelfPermission(
                activity,
                Manifest.permission.WRITE_EXTERNAL_STORAGE
        ) == PackageManager.PERMISSION_GRANTED;
    }

    public static void requestLegacyStoragePermission(Activity activity) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            ActivityCompat.requestPermissions(
                    activity,
                    new String[]{
                            Manifest.permission.WRITE_EXTERNAL_STORAGE,
                            Manifest.permission.READ_EXTERNAL_STORAGE
                    },
                    REQ_STORAGE_PERMISSION
            );
        }
    }
}
