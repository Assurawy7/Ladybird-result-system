"use strict";
const assert=require("assert");
const {canMessage,sharedClassIds}=require("../netlify/functions/_staff-messages-service");
const scope={
 ta:[
  {teacherId:"teacher-a",classArmId:"class-1",active:true},
  {teacherId:"teacher-b",classArmId:"class-1",active:true},
  {teacherId:"teacher-c",classArmId:"class-2",active:true}
 ],
 fta:[{teacherId:"form-a",classArmId:"class-3",active:true},{teacherId:"teacher-b",classArmId:"class-3",active:true}]
};
const actor=(id,role)=>({id,role}), recipient=(id,role)=>({id,role});
assert.strictEqual(canMessage(actor("teacher-a","TEACHER"),recipient("teacher-b","TEACHER"),scope),true,"colleagues assigned to the same class may message");
assert.strictEqual(canMessage(actor("teacher-a","TEACHER"),recipient("teacher-c","TEACHER"),scope),false,"teachers cannot message staff outside their assigned classes");
assert.strictEqual(canMessage(actor("form-a","TEACHER"),recipient("teacher-b","TEACHER"),scope),true,"form-teacher class scope is included");
assert.strictEqual(canMessage(actor("teacher-a","TEACHER"),recipient("form-a","TEACHER"),scope),false,"unrelated form teachers remain isolated");
assert.strictEqual(canMessage(actor("admin","ADMIN"),recipient("teacher-c","TEACHER"),scope),true,"school leadership can message any staff member");
assert.strictEqual(canMessage(actor("accountant","ACCOUNTANT"),recipient("teacher-a","TEACHER"),scope),false,"oversight roles cannot message outside configured scope");
assert.deepStrictEqual(Array.from(sharedClassIds(scope,"teacher-b")).sort(),["class-1","class-3"]);
console.log("staff messaging scope tests: 7 passed, 0 failed.");
