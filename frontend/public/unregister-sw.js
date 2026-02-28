/**
 * Service Worker Unregister Script
 * 
 * This script unregisters any existing service workers and clears their caches.
 * It should be loaded once to clean up old service workers.
 */

(function() {
  'use strict';

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(function(registrations) {
      if (registrations.length === 0) {
        console.log('✅ No service workers registered');
        return;
      }

      console.log(`🔍 Found ${registrations.length} service worker(s), unregistering...`);

      // Unregister all service workers
      const unregisterPromises = registrations.map(function(registration) {
        return registration.unregister().then(function(success) {
          if (success) {
            console.log('✅ Service worker unregistered successfully');
          } else {
            console.warn('⚠️ Service worker unregistration failed');
          }
        });
      });

      // Clear all caches
      if ('caches' in window) {
        caches.keys().then(function(cacheNames) {
          const deletePromises = cacheNames.map(function(cacheName) {
            console.log(`🗑️ Deleting cache: ${cacheName}`);
            return caches.delete(cacheName);
          });

          Promise.all(deletePromises).then(function() {
            console.log('✅ All caches cleared');
          });
        });
      }

      Promise.all(unregisterPromises).then(function() {
        console.log('✅ All service workers unregistered');
        // Reload the page after a short delay to ensure clean state
        setTimeout(function() {
          window.location.reload();
        }, 1000);
      });
    }).catch(function(error) {
      console.error('❌ Error unregistering service workers:', error);
    });
  } else {
    console.log('ℹ️ Service workers not supported in this browser');
  }
})();
