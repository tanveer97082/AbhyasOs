package com.bseb.revisionnotes

import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import java.security.KeyPairGenerator
import java.security.Signature
import java.security.spec.ECGenParameterSpec

@RunWith(RobolectricTestRunner::class)
class OtaBundleManagerSignatureTest {

    @Test
    fun verifyManifestSignature_acceptsValidAndRejectsTamperedOrUnsigned() {
        val kpg = KeyPairGenerator.getInstance("EC")
        kpg.initialize(ECGenParameterSpec("secp256r1"))
        val kp = kpg.generateKeyPair()
        val pubB64 = Base64.encodeToString(kp.public.encoded, Base64.NO_WRAP)

        val version = "v2026.12.16-test"
        val files = JSONArray().apply {
            put(JSONObject().put("path", "portal/exam_portal.js").put("sha256", "a".repeat(64)))
            put(JSONObject().put("path", "notes_data/subjects_index.json").put("sha256", "b".repeat(64)))
        }
        val payload = OtaBundleManager.buildCanonicalSignaturePayload(version, files)
        val signer = Signature.getInstance("SHA256withECDSA")
        signer.initSign(kp.private)
        signer.update(payload.toByteArray(Charsets.UTF_8))
        val sigB64 = Base64.encodeToString(signer.sign(), Base64.NO_WRAP)

        val signedManifest = JSONObject()
            .put("bundleVersion", version)
            .put("signatureAlg", "SHA256withECDSA")
            .put("signature", sigB64)
            .put("files", files)

        assertTrue(
            "Valid ECDSA signature should be accepted",
            OtaBundleManager.verifyManifestSignature(signedManifest, version, files, pubB64),
        )

        val tamperedFiles = JSONArray().apply {
            put(JSONObject().put("path", "portal/exam_portal.js").put("sha256", "c".repeat(64)))
            put(JSONObject().put("path", "notes_data/subjects_index.json").put("sha256", "b".repeat(64)))
        }
        assertFalse(
            "Tampered file sha256 must be rejected",
            OtaBundleManager.verifyManifestSignature(signedManifest, version, tamperedFiles, pubB64),
        )

        val unsignedManifest = JSONObject()
            .put("bundleVersion", version)
            .put("files", files)
        assertFalse(
            "Unsigned manifest must be rejected when public key is configured",
            OtaBundleManager.verifyManifestSignature(unsignedManifest, version, files, pubB64),
        )
    }
}
