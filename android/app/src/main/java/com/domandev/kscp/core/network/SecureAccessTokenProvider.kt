package com.domandev.kscp.core.network

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class SecureAccessTokenProvider(
    context: Context,
) : AccessTokenProvider {

    private val preferences =
        context.applicationContext
            .getSharedPreferences(
                PREFERENCES_NAME,
                Context.MODE_PRIVATE,
            )

    @Synchronized
    override fun getToken(): String? {
        val encryptedToken =
            preferences.getString(
                ENCRYPTED_TOKEN_KEY,
                null,
            )

        val initializationVector =
            preferences.getString(
                INITIALIZATION_VECTOR_KEY,
                null,
            )

        if (
            encryptedToken.isNullOrBlank() ||
            initializationVector.isNullOrBlank()
        ) {
            return null
        }

        return try {
            decrypt(
                encryptedToken =
                    encryptedToken,
                initializationVector =
                    initializationVector,
            )
        } catch (_: Exception) {
            clearStoredValues()
            null
        }
    }

    @Synchronized
    override fun updateToken(
        token: String,
    ) {
        require(token.isNotBlank()) {
            "저장할 인증 토큰이 비어 있습니다."
        }

        val encryptedValue =
            encrypt(token)

        val saved =
            preferences.edit()
                .putString(
                    ENCRYPTED_TOKEN_KEY,
                    encryptedValue.encryptedToken,
                )
                .putString(
                    INITIALIZATION_VECTOR_KEY,
                    encryptedValue
                        .initializationVector,
                )
                .commit()

        check(saved) {
            "인증 토큰을 저장하지 못했습니다."
        }
    }

    @Synchronized
    override fun clearToken() {
        clearStoredValues()
    }

    private fun encrypt(
        plainText: String,
    ): EncryptedValue {
        val cipher =
            Cipher.getInstance(
                TRANSFORMATION,
            )

        cipher.init(
            Cipher.ENCRYPT_MODE,
            getOrCreateSecretKey(),
        )

        val encryptedBytes =
            cipher.doFinal(
                plainText.toByteArray(
                    Charsets.UTF_8,
                ),
            )

        return EncryptedValue(
            encryptedToken =
                Base64.encodeToString(
                    encryptedBytes,
                    Base64.NO_WRAP,
                ),
            initializationVector =
                Base64.encodeToString(
                    cipher.iv,
                    Base64.NO_WRAP,
                ),
        )
    }

    private fun decrypt(
        encryptedToken: String,
        initializationVector: String,
    ): String {
        val encryptedBytes =
            Base64.decode(
                encryptedToken,
                Base64.NO_WRAP,
            )

        val ivBytes =
            Base64.decode(
                initializationVector,
                Base64.NO_WRAP,
            )

        val cipher =
            Cipher.getInstance(
                TRANSFORMATION,
            )

        cipher.init(
            Cipher.DECRYPT_MODE,
            getOrCreateSecretKey(),
            GCMParameterSpec(
                AUTHENTICATION_TAG_LENGTH,
                ivBytes,
            ),
        )

        val decryptedBytes =
            cipher.doFinal(
                encryptedBytes,
            )

        return decryptedBytes.toString(
            Charsets.UTF_8,
        )
    }

    private fun getOrCreateSecretKey():
        SecretKey {
        val keyStore =
            KeyStore.getInstance(
                ANDROID_KEY_STORE,
            ).apply {
                load(null)
            }

        val existingKey =
            keyStore.getKey(
                KEY_ALIAS,
                null,
            ) as? SecretKey

        if (existingKey != null) {
            return existingKey
        }

        val keyGenerator =
            KeyGenerator.getInstance(
                KeyProperties
                    .KEY_ALGORITHM_AES,
                ANDROID_KEY_STORE,
            )

        val keySpecification =
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties
                    .PURPOSE_ENCRYPT or
                    KeyProperties
                        .PURPOSE_DECRYPT,
            )
                .setBlockModes(
                    KeyProperties
                        .BLOCK_MODE_GCM,
                )
                .setEncryptionPaddings(
                    KeyProperties
                        .ENCRYPTION_PADDING_NONE,
                )
                .setKeySize(256)
                .build()

        keyGenerator.init(
            keySpecification,
        )

        return keyGenerator.generateKey()
    }

    private fun clearStoredValues() {
        preferences.edit()
            .remove(
                ENCRYPTED_TOKEN_KEY,
            )
            .remove(
                INITIALIZATION_VECTOR_KEY,
            )
            .commit()
    }

    private data class EncryptedValue(
        val encryptedToken: String,
        val initializationVector: String,
    )

    companion object {
        const val PREFERENCES_NAME =
            "secure_auth"

        private const val ENCRYPTED_TOKEN_KEY =
            "encrypted_access_token"

        private const val INITIALIZATION_VECTOR_KEY =
            "access_token_iv"

        private const val KEY_ALIAS =
            "care_advisor_access_token_key"

        private const val ANDROID_KEY_STORE =
            "AndroidKeyStore"

        private const val TRANSFORMATION =
            "AES/GCM/NoPadding"

        private const val AUTHENTICATION_TAG_LENGTH =
            128
    }
}