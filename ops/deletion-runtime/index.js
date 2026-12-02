const {initializeApp}=require('firebase-admin/app');
initializeApp();
require('firebase-admin/firestore').getFirestore().settings({ignoreUndefinedProperties:true});
require('firebase-functions/v2').setGlobalOptions({region:'us-central1',minInstances:0,maxInstances:1,concurrency:1,cpu:1,memory:'512MiB'});
const recovery=require('./functions/src/deleteAccountData');
exports.continueAccountDeletion=recovery.continueAccountDeletion;
exports.removeDeletedAccountUpload=recovery.removeDeletedAccountUpload;
exports.recoverAccountDeletions=recovery.recoverAccountDeletions;
exports.deleteClosetItem=require('./functions/src/deleteClosetItem').deleteClosetItem;
