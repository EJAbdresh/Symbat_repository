export interface UtilityParam {
  flag: string;
  description: string;
}

export interface UtilityExample {
  title: string;
  command: string;
  output: string;
}

export interface MysqlUtilitySpec {
  id: 'mysql' | 'mysqladmin' | 'mysqlcheck' | 'mysqldump' | 'mysqlshow' | 'perror';
  name: string;
  shortPurpose: string;
  description: string;
  exampleCommand: string;
  parameters: UtilityParam[];
  exampleOutput: string;
  interactiveExamples: UtilityExample[];
}

export const MYSQL_UTILITIES: MysqlUtilitySpec[] = [
  {
    id: 'mysql',
    name: 'mysql',
    shortPurpose: 'MySQL серверіне қосылу және SQL сұрауларын орындау',
    description:
      'Интерактивті терминал режимінде немесе пакеттік сценарийлер арқылы MySQL серверіне қосылып, SQL командаларын тікелей орындауға арналған негізгі клиенттік утилита.',
    exampleCommand: 'mysql -h 10.24.0.10 -P 3306 -u dba_almas -p -D commerce_prod -e "SHOW TABLES;"',
    parameters: [
      { flag: '-h, --host', description: 'Қосылатын MySQL серверінің IP мекенжайы немесе хост атауы.' },
      { flag: '-P, --port', description: 'Сервер порты (әдепкі бойынша 3306).' },
      { flag: '-u, --user', description: 'Аутентификация үшін MySQL пайдаланушы аты.' },
      { flag: '-p, --password', description: 'Құпиясөзді интерактивті түрде сұрау.' },
      { flag: '-D, --database', description: 'Қосылғаннан кейін бірден таңдалатын деректер қоры.' },
      { flag: '-e, --execute', description: 'Берілген SQL командасын орындап, нәтижені шығару.' },
    ],
    exampleOutput: `+--------------------------+
| Tables_in_commerce_prod  |
+--------------------------+
| customers                |
| orders                   |
| products                 |
+--------------------------+
3 rows in set (0.01 sec)`,
    interactiveExamples: [
      {
        title: 'Кестелер тізімін алу',
        command: 'mysql -h 10.24.0.10 -u dba_almas -p -D commerce_prod -e "SHOW TABLES;"',
        output: `+--------------------------+
| Tables_in_commerce_prod  |
+--------------------------+
| customers                |
| orders                   |
| products                 |
+--------------------------+
3 rows in set (0.01 sec)`,
      },
      {
        title: 'Белсенді қосылымдар санын тексеру',
        command: 'mysql -u dba_almas -p -e "SHOW STATUS LIKE \'Threads_connected\';"',
        output: `+-------------------+-------+
| Variable_name     | Value |
+-------------------+-------+
| Threads_connected | 42    |
+-------------------+-------+
1 row in set (0.00 sec)`,
      },
    ],
  },
  {
    id: 'mysqladmin',
    name: 'mysqladmin',
    shortPurpose: 'Сервер күйін басқару, ping, қайта жүктеу және әкімшілік операциялар',
    description:
      'Сервердің жұмыс күйін тексеру, қосылым процестерін қарау, кэш буферлерін тазарту, құпиясөздерді өзгерту және серверді қауіпсіз тоқтату үшін қолданылатын әкімшілік құрал.',
    exampleCommand: 'mysqladmin -h 10.24.0.10 -u dba_almas -p status extended-status',
    parameters: [
      { flag: 'ping', description: 'MySQL серверінің қолжетімділігін жылдам тексеру.' },
      { flag: 'status', description: 'Сервердің жұмыс уақыты, ағындар және сұраулар статистикасын көрсету.' },
      { flag: 'processlist', description: 'Қазіргі уақытта орындалып жатқан барлық ағындар тізімін шығару.' },
      { flag: 'flush-privileges', description: 'Құқықтар кестесін (grant tables) жедел жадта қайта жүктеу.' },
      { flag: 'shutdown', description: 'MySQL серверін барлық транзакцияларды аяқтап, қауіпсіз өшіру.' },
    ],
    exampleOutput: `Uptime: 1842960  Threads: 42  Questions: 261700320  Slow queries: 18  Opens: 4120  Flush tables: 3  Open tables: 1420  Queries per second avg: 142.001`,
    interactiveExamples: [
      {
        title: 'Сервер күйін және жүктемесін тексеру',
        command: 'mysqladmin -h 10.24.0.10 -u dba_almas -p status',
        output: `Uptime: 1842960  Threads: 42  Questions: 261700320  Slow queries: 18  Opens: 4120  Flush tables: 3  Open tables: 1420  Queries per second avg: 142.001`,
      },
      {
        title: 'Сервер қолжетімділігін (ping) тексеру',
        command: 'mysqladmin -h 10.24.0.10 -u dba_almas -p ping',
        output: `mysqld is alive`,
      },
    ],
  },
  {
    id: 'mysqlcheck',
    name: 'mysqlcheck',
    shortPurpose: 'Кестелерді тексеру, қалпына келтіру, талдау және оңтайландыру',
    description:
      'Сервер жұмыс істеп тұрған кезде деректер қоры кестелерінің бүтіндігін тексеруге (CHECK), индекстер статистикасын жаңартуға (ANALYZE) және фрагментацияны жоюға (OPTIMIZE) мүмкіндік береді.',
    exampleCommand: 'mysqlcheck -u dba_almas -p --optimize --databases commerce_prod billing_ledger',
    parameters: [
      { flag: '--check (-c)', description: 'Кестелердегі құрылымдық және индекс қателерін тексеру.' },
      { flag: '--repair (-r)', description: 'Бүлінген кесте индекстері мен жолдарын қалпына келтіру.' },
      { flag: '--analyze (-a)', description: 'Оңтайландырғыш (optimizer) үшін кілттер статистикасын жаңарту.' },
      { flag: '--optimize (-o)', description: 'Бос орындарды тығыздап, кесте өнімділігін арттыру.' },
      { flag: '--all-databases (-A)', description: 'Сервердегі барлық деректер қорларын толық тексеру.' },
    ],
    exampleOutput: `commerce_prod.customers                            OK
commerce_prod.orders                               OK
commerce_prod.products                             OK
billing_ledger.invoices                            OK
billing_ledger.transactions                        OK`,
    interactiveExamples: [
      {
        title: 'Кестелерді оңтайландыру',
        command: 'mysqlcheck -u dba_almas -p --optimize --databases commerce_prod billing_ledger',
        output: `commerce_prod.customers                            OK
commerce_prod.orders                               OK
commerce_prod.products                             OK
billing_ledger.invoices                            OK
billing_ledger.transactions                        OK`,
      },
      {
        title: 'Индекс статистикасын талдау',
        command: 'mysqlcheck -u dba_almas -p --analyze commerce_prod orders',
        output: `commerce_prod.orders                               OK`,
      },
    ],
  },
  {
    id: 'mysqldump',
    name: 'mysqldump',
    shortPurpose: 'Деректер қорының резервтік көшірмесін жасау және SQL экспорттау',
    description:
      'Деректер қорының құрылымы (DDL) мен барлық жазбаларын (DML) логикалық SQL файлына экспорттауға арналған стандартты резервтік көшіру утилитасы.',
    exampleCommand: 'mysqldump -u dba_almas -p --single-transaction --routines --triggers commerce_prod > commerce_prod_20261203.sql',
    parameters: [
      { flag: '--single-transaction', description: 'InnoDB кестелерін бұғаттамай, келісілген (consistent) көшірме алу.' },
      { flag: '--routines', description: 'Сақталған процедуралар мен функцияларды көшірмеге қосу.' },
      { flag: '--triggers', description: 'Кесте триггерлерін экспортқа қосу.' },
      { flag: '--no-data (-d)', description: 'Деректерсіз тек кесте схемасын (CREATE TABLE) экспорттау.' },
      { flag: '--all-databases (-A)', description: 'Барлық деректер қорларының толық резервтік көшірмесін жасау.' },
    ],
    exampleOutput: `-- mysqldump: [Success] Exporting schema and data for 'commerce_prod'
-- Tables exported: customers (124,500 rows), orders (482,910 rows), products (18,420 rows)
-- File created: commerce_prod_20261203.sql (1.42 GB) in 48.2s`,
    interactiveExamples: [
      {
        title: 'Транзакциялық толық көшірме',
        command: 'mysqldump -u dba_almas -p --single-transaction --routines commerce_prod > commerce_prod_20261203.sql',
        output: `-- mysqldump: [Success] Exporting schema and data for 'commerce_prod'
-- Tables exported: customers (124,500 rows), orders (482,910 rows), products (18,420 rows)
-- File created: commerce_prod_20261203.sql (1.42 GB) in 48.2s`,
      },
      {
        title: 'Тек схема құрылымын экспорттау',
        command: 'mysqldump -u dba_almas -p --no-data commerce_prod > commerce_schema.sql',
        output: `-- Schema-only dump completed for 'commerce_prod'
-- 3 table definitions exported to commerce_schema.sql`,
      },
    ],
  },
  {
    id: 'mysqlshow',
    name: 'mysqlshow',
    shortPurpose: 'Деректер қорларын, кестелерді, бағандарды және сервер ақпаратын көрсету',
    description:
      'SQL сұрауларын жазбай-ақ терминалдан деректер қорларының тізімін, кесте құрылымын, баған типтерін және индекстер туралы ақпаратты жылдам қарау құралы.',
    exampleCommand: 'mysqlshow -u dba_almas -p --count commerce_prod',
    parameters: [
      { flag: '--count', description: 'Әр кестедегі жолдар мен бағандар санын көрсету.' },
      { flag: '--keys (-k)', description: 'Кестедегі барлық индекстер мен кілттер туралы мәлімет шығару.' },
      { flag: '--status (-i)', description: 'Кесте қозғалтқышы (Engine), өлшемі және кодталуын көрсету.' },
      { flag: 'db_name [tbl_name]', description: 'Нақты деректер қоры немесе кесте бағандарын сүзу.' },
    ],
    exampleOutput: `Database: commerce_prod
+-----------+----------+------------+
|  Tables   | Columns  | Total Rows |
+-----------+----------+------------+
| customers |        5 |     124500 |
| orders    |        5 |     482910 |
| products  |        5 |      18420 |
+-----------+----------+------------+`,
    interactiveExamples: [
      {
        title: 'Кестелер мен жолдар санын көрсету',
        command: 'mysqlshow -u dba_almas -p --count commerce_prod',
        output: `Database: commerce_prod
+-----------+----------+------------+
|  Tables   | Columns  | Total Rows |
+-----------+----------+------------+
| customers |        5 |     124500 |
| orders    |        5 |     482910 |
| products  |        5 |      18420 |
+-----------+----------+------------+`,
      },
      {
        title: 'Барлық деректер қорларын қарау',
        command: 'mysqlshow -u dba_almas -p',
        output: `+--------------------+
|     Databases      |
+--------------------+
| analytics_dw       |
| audit_archive      |
| billing_ledger     |
| commerce_prod      |
| hr_registry        |
+--------------------+`,
      },
    ],
  },
  {
    id: 'perror',
    name: 'perror',
    shortPurpose: 'MySQL және жүйелік қате кодтарының мағынасын түсіндіру',
    description:
      'MySQL сервері немесе операциялық жүйе қайтарған сандық қате кодтарының (мысалы, errno 13, 28, 1045, 1062) нақты себебі мен сипаттамасын шығаратын диагностикалық утилита.',
    exampleCommand: 'perror 13 28 1062',
    parameters: [
      { flag: 'errorcode ...', description: 'Түсіндірмесі қажет бір немесе бірнеше сандық қате коды.' },
      { flag: '--verbose (-v)', description: 'Қате туралы кеңейтілген техникалық сипаттаманы көрсету.' },
      { flag: '--silent (-s)', description: 'Қосымша префикстерсіз тек қате мәтінін шығару.' },
    ],
    exampleOutput: `OS error code  13:  Permission denied
OS error code  28:  No space left on device
MySQL error code MY-001062 (ER_DUP_ENTRY): Duplicate entry '%-.192s' for key %d`,
    interactiveExamples: [
      {
        title: 'Кең таралған жүйелік және MySQL қателері',
        command: 'perror 13 28 1062',
        output: `OS error code  13:  Permission denied
OS error code  28:  No space left on device
MySQL error code MY-001062 (ER_DUP_ENTRY): Duplicate entry '%-.192s' for key %d`,
      },
      {
        title: 'Аутентификация және қосылым қатесі',
        command: 'perror 1045 2002',
        output: `MySQL error code MY-001045 (ER_ACCESS_DENIED_ERROR): Access denied for user '%s'@'%s' (using password: %s)
MySQL error code MY-002002 (CR_CONNECTION_ERROR): Can't connect to local MySQL server through socket '%s' (%d)`,
      },
    ],
  },
];
