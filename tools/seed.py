import json
pg='https://www.postgresql.org/docs/19/'
java='https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/'
linux='https://man7.org/linux/man-pages/man'
aws='https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/'
kafka='https://kafka.apache.org/41/design/design/'
jls='https://docs.oracle.com/javase/specs/jls/se21/html/jls-17.html'
rfc='https://www.rfc-editor.org/rfc/rfc'
urls=[pg+'transaction-iso.html',java+'HashMap.html',linux+'7/epoll.7.html',pg+'warm-standby.html',rfc+'6298','https://www.kernel.org/doc/html/latest/kernel-hacking/false-sharing.html',aws,pg+'wal-intro.html',jls,kafka,pg+'explicit-locking.html','https://docs.oracle.com/en/java/javase/21/gctuning/garbage-first-g1-garbage-collector1.html',linux+'2/mmap.2.html',pg+'queries-limit.html','https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/Flow.Subscription.html']
cards=[]
domains=['Базы данных','Java и JVM','Операционные системы','Распределённые системы','Сети','Архитектура','Backend']
modules=['Транзакции','Коллекции','Ввод-вывод','Репликация','TCP','Память','Надёжность','Хранение','Конкурентность','Доставка','Транзакции','GC','Память','Запросы','Потоки']
for i,line in enumerate(open('curriculum/lessons.txt')):
 n,topic,title,body,detail,*extra=line.strip().split('|')
 n=int(n)
 c=dict(id='cs-'+str(i+1),domain=domains[[0,1,2,3,4,5,6,0,1,3,0,1,2,0,6][n]],module=modules[n],topic=topic,title=title,body=body,detail=detail,source=urls[n],section=topic,verified=True,minutes=1,level=['Foundation','Middle','Advanced'][[1,0,1,1,2,1,1,0,2,1,2,0,1,0,1][n]],requires=[],related=[],type='concept')
 if extra:
  t,*args=extra
  c.update(type=t)
  if t=='visual':c.update(model=args[0],config={'rate':3,'capacity':6})
  if t=='flash':c.update(answer=args[0])
  if t=='interview':c.update(zip(['answer','mistakes','followup','goal'],args))
  if t=='experiment':c.update(minutes=5,**dict(zip(['language','code','env','expected','change'],args)))
  if t in ['quiz','prediction','bug','incident']:
   if t in ['prediction','bug']:c.update(language=args.pop(0),code=args.pop(0))
   if t=='incident':c.update(diagnosis=args.pop(0),fix=args.pop(0),prevent=args.pop(0))
   c.update(correct=int(args.pop(0)),options=args[::2],why=args[1::2])
  if 'code' in c:c['code']=c['code'].replace('~','\n')
 cards.append(c)
for a,b in [(1,8),(1,11),(2,9),(4,8),(5,7),(6,13),(7,15),(9,12),(10,15)]:
 cards[a-1]['related'].append('cs-'+str(b))
 cards[b-1]['related'].append('cs-'+str(a))
for a,b in [(1,11),(8,4),(2,9)]:cards[b-1]['requires'].append('cs-'+str(a))
for path in ['content/published/cards.json','apps/web/public/cards.json']:json.dump(cards,open(path,'w'),ensure_ascii=False,indent=2)
