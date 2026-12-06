import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync} from 'node:fs';
import path from 'node:path';
export function openDatabase(filename){
  if(filename!==':memory:')mkdirSync(path.dirname(filename),{recursive:true});
  const db=new DatabaseSync(filename);db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
  if(db.prepare('PRAGMA user_version').get().user_version===0){
    db.exec('BEGIN IMMEDIATE');
    try{db.exec(readFileSync(new URL('../drizzle/0000_lumpy_darwin.sql',import.meta.url),'utf8'));db.exec('PRAGMA user_version=1; COMMIT');}catch(e){db.exec('ROLLBACK');db.close();throw e}
  }
  return {prepare(sql){const statement=db.prepare(sql);return {bind(...args){return {async first(){return statement.get(...args)||null},async run(){return statement.run(...args)}}}}},close(){db.close()}};
}
