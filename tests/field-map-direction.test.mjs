import test from 'node:test';
import assert from 'node:assert/strict';
import {directionMapPoints,roadMapPoints} from '../lib/field-map-direction.ts';
const current={lat:-23.55,lon:-46.63},target={lat:-23.4,lon:-46.45};
test('fallback joins GPS and destination without inventing streets',()=>{assert.deepEqual(directionMapPoints(current,target,true,false),[[-23.55,-46.63],[-23.4,-46.45]]);});
test('road takes precedence; non-navigation contexts have no fallback',()=>{assert.deepEqual(directionMapPoints(current,target,true,true),[]);assert.deepEqual(directionMapPoints(current,target,false,false),[]);});
test('missing, invalid, zero or identical positions never create false lines',()=>{for(const p of [null,undefined,{lat:0,lon:0},{lat:NaN,lon:-46},{lat:91,lon:-46},{lat:-23,lon:181},current])assert.deepEqual(directionMapPoints(current,p,true,false),[]);});
test('road coordinates preserve the real geometry in Leaflet order; reject invalid geometry entirely',()=>{assert.deepEqual(roadMapPoints([[-46.63,-23.55],[-46.5,-23.48],[-46.45,-23.4]]),[[-23.55,-46.63],[-23.48,-46.5],[-23.4,-46.45]]);assert.deepEqual(roadMapPoints([[-46,-23],[0,0]]),[]);assert.deepEqual(roadMapPoints([[-46,-23]]),[]);assert.deepEqual(roadMapPoints(undefined),[]);});
