package com.domandev.kscp

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.domandev.kscp.core.network.SecureAccessTokenProvider
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class SecureAccessTokenProviderTest {

    private lateinit var provider:
        SecureAccessTokenProvider

    @Before
    fun setUp() {
        val context =
            InstrumentationRegistry
                .getInstrumentation()
                .targetContext

        provider =
            SecureAccessTokenProvider(
                context,
            )

        provider.clearToken()
    }

    @After
    fun tearDown() {
        provider.clearToken()
    }

    @Test
    fun tokenPersistsAcrossProviderInstances() {
        provider.updateToken(
            "secure-test-token",
        )

        val context =
            InstrumentationRegistry
                .getInstrumentation()
                .targetContext

        val recreatedProvider =
            SecureAccessTokenProvider(
                context,
            )

        assertEquals(
            "secure-test-token",
            recreatedProvider.getToken(),
        )
    }

    @Test
    fun clearTokenRemovesStoredToken() {
        provider.updateToken(
            "secure-test-token",
        )

        provider.clearToken()

        assertNull(
            provider.getToken(),
        )
    }
}