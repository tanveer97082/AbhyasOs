package com.bseb.revisionnotes

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files

/**
 * Pure-JVM unit tests for ClassBundleManager security and storage guards
 * (no Robolectric or Android runtime required).
 */
class ClassBundleManagerTest {

    @Test
    fun isSafeRelativePathAcceptsValidJsonAndRejectsTraversalOrBadExtensions() {
        assertTrue(ClassBundleManager.isSafeRelativePath("physics/ch01.json"))
        assertTrue(ClassBundleManager.isSafeRelativePath("subjects_index.json"))
        assertTrue(ClassBundleManager.isSafeRelativePath("class_12/math-01.JSON"))

        assertFalse(ClassBundleManager.isSafeRelativePath(""))
        assertFalse(ClassBundleManager.isSafeRelativePath("/etc/passwd.json"))
        assertFalse(ClassBundleManager.isSafeRelativePath("../secret.json"))
        assertFalse(ClassBundleManager.isSafeRelativePath("physics/../secret.json"))
        assertFalse(ClassBundleManager.isSafeRelativePath("physics\\ch01.json"))
        assertFalse(ClassBundleManager.isSafeRelativePath("physics/ch01.js"))
        assertFalse(ClassBundleManager.isSafeRelativePath("physics/ch01.json.exe"))
        assertFalse(ClassBundleManager.isSafeRelativePath("physics/ch 01.json"))
    }

    @Test
    fun safeResolveFileStaysWithinBaseDirectory() {
        val base = Files.createTempDirectory("abhyas-bundle-test").toFile()
        try {
            val ok = ClassBundleManager.safeResolveFile(base, "physics/ch01.json")
            assertNotNull(ok)
            assertTrue(ok!!.path.startsWith(base.canonicalFile.path + File.separator))

            assertNull(ClassBundleManager.safeResolveFile(base, "../escape.json"))
            assertNull(ClassBundleManager.safeResolveFile(base, "/abs/path.json"))
            assertNull(ClassBundleManager.safeResolveFile(base, "sub/script.sh"))
        } finally {
            base.deleteRecursively()
        }
    }

    @Test
    fun computeFileSha256MatchesKnownDigest() {
        val tmp = File.createTempFile("abhyas-sha-test", ".json")
        try {
            tmp.writeText("abc", Charsets.UTF_8)
            assertEquals(
                "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
                ClassBundleManager.computeFileSha256(tmp)
            )
        } finally {
            tmp.delete()
        }
    }

    @Test
    fun hasEnoughStorageEnforcesHeadroomAndHandlesZeroUnknowns() {
        val mb = 1024L * 1024L
        assertTrue(ClassBundleManager.hasEnoughStorage(usableBytes = 100 * mb, requiredBytes = 78 * mb))
        assertFalse(ClassBundleManager.hasEnoughStorage(usableBytes = 90 * mb, requiredBytes = 78 * mb))
        assertFalse(ClassBundleManager.hasEnoughStorage(usableBytes = 15 * mb, requiredBytes = 1 * mb))
        assertTrue(ClassBundleManager.hasEnoughStorage(usableBytes = 10 * mb, requiredBytes = 0L))
        assertTrue(ClassBundleManager.hasEnoughStorage(usableBytes = 0L, requiredBytes = 78 * mb))
    }
}
