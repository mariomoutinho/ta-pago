<?php
declare(strict_types=1);
namespace TaPago;

trait Students {
    private function issueStudentAccess(array $student): array {
        ensure($student['email']&&$student['linkStatus']!=='ended','Confira o e-mail e o vínculo do aluno antes de enviar o acesso.',409);
        $enrollment=$this->db->one('EnrollmentRequest','studentId=?',[$student['id']]);
        ensure(!$enrollment||$enrollment['status']==='active','Aprove o cadastro antes de enviar o acesso.',409);
        $existing=$student['accountId']?$this->db->one('User','id=?',[$student['accountId']],true):$this->db->one('User','email=?',[strtolower($student['email'])],true);
        ensure(!$existing||$existing['role']==='student','Este e-mail já pertence a uma conta profissional. Use o e-mail do aluno.',409);
        $email=$existing['email']??strtolower($student['email']);$linked=(bool)$student['accountId'];$password=null;
        $url=$this->config['origin'].$this->config['basePath'].'/entrar?email='.rawurlencode($email);
        if(!$existing||($linked&&str_starts_with($existing['passwordHash'],'initial-pin:'))){
            $password=str_pad((string)random_int(0,9999),4,'0',STR_PAD_LEFT);$hash='initial-pin:'.passwordHash($password);
            $account=$existing?$this->db->update('User',$existing['id'],['passwordHash'=>$hash]):$this->db->create('User',['name'=>$student['name'],'email'=>$email,'role'=>'student','passwordHash'=>$hash]);
            $this->db->update('Student',$student['id'],['accountId'=>$account['id'],'linkStatus'=>'active']);
            $this->db->query('DELETE FROM Invitation WHERE studentId=?',[$student['id']]);$linked=true;
        }elseif(!$linked){
            $code=bin2hex(random_bytes(32));$this->db->query('DELETE FROM Invitation WHERE studentId=?',[$student['id']]);
            $this->db->create('Invitation',['studentId'=>$student['id'],'tokenHash'=>hash('sha256',$code),'expiresAt'=>at(time()+172800)]);
            $url=$this->config['origin'].$this->config['basePath'].'/ativar?convite='.$code;
        }
        return ['name'=>$student['name'],'email'=>$email,'phone'=>$student['phone'],'url'=>$url,'linked'=>$linked,...($password!==null?['password'=>$password]:[])];
    }
    private function teacher(string $id): array { $u=$this->db->required('User','id=?',[$id]); return ['name'=>$u['name']]; }
    private function history(string $id,string $action,array $detail=[]): void {
        $this->db->create('HistoryEntry',['studentId'=>$id,'action'=>$action,'detail'=>$detail?:new \stdClass()]);
    }
    private function student(string $id,bool $mine): array {
        if ($mine) $this->pupil(); else $this->personal();
        return $this->db->required('Student','id=? AND '.($mine?'accountId=?':'personalId=? AND linkStatus<>\'ended\''),[$id,$this->user['id']],$this->writing);
    }
    private function programAccess(?string $id,?string $owner=null): void {
        if ($id) ensure($this->db->one('Program','id=? AND ownerId=?',[$id,$owner??$this->user['id']])!==null,'Programa não disponível');
    }
    private function studentData(array $body): array {
        $data=$this->validation->parse('studentSchema',$body);
        foreach (['birthDate','nextEvaluationDate','programId'] as $field) $data[$field]=($data[$field]??'')?:null;
        ensure(!$data['birthDate'] || $data['birthDate']<=gmdate('Y-m-d'),'Nascimento não pode estar no futuro');
        $this->programAccess($data['programId']); return $data;
    }
    private function studentDetail(array $s,bool $mine=false): array {
        $s['program']=$s['programId']?$this->db->one('Program','id=?',[$s['programId']]):null;
        $s['evaluations']=array_map(fn($e)=>$this->evaluation($e),$this->db->rows('Evaluation','studentId=?',[$s['id']],'date DESC, createdAt DESC'));
        $s['records']=$this->db->rows('TrackingRecord','studentId=?',[$s['id']],'date DESC, createdAt DESC');
        $s['history']=$this->db->rows('HistoryEntry','studentId=?',[$s['id']],'createdAt DESC');
        if ($mine) $s['personal']=$this->teacher($s['personalId']);
        return $s;
    }
    private function revoke(array $s,bool $mine): array {
        $this->db->update('Student',$s['id'],['linkStatus'=>'ended']);
        $registration=$this->db->one('EnrollmentRequest','studentId=?',[$s['id']],true);
        if ($registration) {
            $this->db->update('EnrollmentRequest',$registration['id'],['status'=>'inactive','healthPayload'=>null]);
            $this->db->create('EnrollmentEvent',['requestId'=>$registration['id'],'status'=>'inactive']);
        }
        $this->db->query('DELETE FROM Invitation WHERE studentId=?',[$s['id']]);
        $this->history($s['id'],$mine?'Vínculo encerrado pelo aluno':'Vínculo encerrado pelo personal');
        return ['ok'=>true];
    }
    private function studentRoute(string $method,bool $mine,?string $id,string $tail,array $body): mixed {
        if (!$id) {
            $this->personal();
            if($method==='GET'&&($_GET['overview']??'')==='1'){
                header('Cache-Control: private, no-store');
                $students=$this->db->rows('Student',"personalId=? AND linkStatus<>'ended'",[$this->user['id']],'name ASC');$today=$this->trainingDate();$month=substr($today,0,7);
                $calendars=studentAttendanceCalendars($this->db,$students,$month,$today);$accounts=array_values(array_filter(array_column($students,'accountId')));$avatars=[];
                if($accounts)foreach($this->db->query('SELECT userId FROM SocialProfile WHERE avatarAssetId IS NOT NULL AND userId IN ('.implode(',',array_fill(0,count($accounts),'?')).')',$accounts)->fetchAll(\PDO::FETCH_COLUMN) as $account)$avatars[$account]=true;
                return ['month'=>$month,'asOf'=>$today,'students'=>array_map(function($s)use($calendars,$avatars){$c=$calendars[$s['id']];return [...array_intersect_key($s,array_flip(['id','name','email','phone','status','accountId','linkStatus'])),'avatarUrl'=>$s['accountId']&&isset($avatars[$s['accountId']])?'/api/social/users/'.$s['accountId'].'/avatar':null,'engagement'=>['monthTotal'=>$c['total'],'trainedDays'=>count($c['days']),'weeklyAverage'=>$c['overview']['weeklyAverage'],'lastDate'=>$c['overview']['lastDate']]];},$students)];
            }
            if ($method==='GET') return array_map(function($s) {
                $s['program']=$s['programId']?$this->db->one('Program','id=?',[$s['programId']]):null;
                $s['evaluations']=array_map(fn($e)=>array_intersect_key($e,array_flip(['id','date','status'])),array_slice($this->db->rows('Evaluation','studentId=?',[$s['id']],'date DESC, createdAt DESC'),0,1)); return $s;
            },$this->db->rows('Student',"personalId=? AND linkStatus<>'ended'",[$this->user['id']],'name ASC'));
            if ($method==='POST') {
                $sendAccess=$body['sendAccess']??false;
                ensure(is_bool($sendAccess),'Opção de envio inválida');
                $data=$this->studentData($body);
                ensure(!$sendAccess || ($data['email'] && preg_match('/^\+[1-9]\d{7,14}$/D',$data['phone'])===1),'Informe e-mail e WhatsApp com DDI para enviar o acesso.');
                $s=$this->db->create('Student',[...$data,'personalId'=>$this->user['id']]);
                if ($sendAccess) {
                    $access=$this->issueStudentAccess($s);$s=$this->db->required('Student','id=?',[$s['id']]);$s['access']=$access;
                }
                $this->history($s['id'],'Cadastro criado'); $this->status=201; return $s;
            }
            throw new HttpError(404,'Recurso não encontrado');
        }
        $s=$this->student($id,$mine);
        if ($tail==='/workout-calendar' && $method==='GET' && !$mine) return $this->attendanceCalendar($s);
        if ($tail==='/access' && $method==='POST' && !$mine) return $this->issueStudentAccess($s);
        if ($tail==='' && $method==='GET') return $this->studentDetail($s,$mine);
        if ($tail==='' && $method==='PUT' && !$mine) {
            $updated=$this->db->update('Student',$id,$this->studentData($body));
            $this->history($id,'Cadastro atualizado',['before'=>$s]); return $updated;
        }
        if ($tail==='' && $method==='DELETE') {
            ensure($mine || !$s['accountId'],'Encerre o vínculo; a exclusão pertence ao aluno',409);
            $this->db->delete('Student',$id); return ['ok'=>true];
        }
        if ($tail==='/export' && $method==='GET') {
            $s=$this->studentDetail($s,$mine);
            $s['workoutPlans']=array_map(fn($p)=>$this->plan($p),$this->db->rows('WorkoutPlan','studentId=?'.($mine?" AND publishedAt IS NOT NULL AND status='ativo'":" AND status<>'excluido'"),[$id]));
            return ['formatVersion'=>1,'exportedAt'=>now(),'student'=>$s];
        }
        if ($tail==='/revoke' && $method==='POST') return $this->revoke($s,$mine);
        if ($tail==='/invite' && $method==='POST' && !$mine) {
            ensure(!$s['accountId'],'Aluno já vinculado',409);
            $code=bin2hex(random_bytes(32));
            $this->db->query('DELETE FROM Invitation WHERE studentId=?',[$id]);
            $this->db->create('Invitation',['studentId'=>$id,'tokenHash'=>hash('sha256',$code),'expiresAt'=>at(time()+172800)]);
            return ['code'=>$code,'expiresInHours'=>48];
        }
        if ($tail==='/workout-plans' && !$mine) {
            if ($method==='GET') return array_map(fn($p)=>$this->plan($p),$this->db->rows('WorkoutPlan',"studentId=? AND status<>'excluido'",[$id],'startsAt DESC'));
            if ($method==='POST') { $this->status=201; return $this->savePlan($id,$body); }
        }
        if (preg_match('~^/evaluations(?:/([^/]+))?$~D',$tail,$m)) {
            $evaluation=isset($m[1])?$this->db->required('Evaluation','id=? AND studentId=?',[$m[1],$id],$this->writing):null;
            if ($mine) {
                ensure($method==='PUT' && $evaluation!==null,'Operação não permitida',403);
                ensure($s['linkStatus']==='active','Vínculo encerrado',403);
                $body=[...$evaluation,'answers'=>$body['answers']??null];
            }
            if (($method==='POST' && !$evaluation)||($method==='PUT' && $evaluation)) {
                if (!$evaluation) $this->status=201;
                return $this->saveEvaluation($s,$body,$evaluation);
            }
            if ($method==='DELETE' && $evaluation && !$mine) {
                ensure($evaluation['status']!=='concluida','Avaliações concluídas são preservadas',409);
                $this->db->delete('Evaluation',$evaluation['id']); $this->history($id,'Rascunho excluído',['evaluationId'=>$evaluation['id']]); return ['ok'=>true];
            }
        }
        if (preg_match('~^/records(?:/([^/]+))?$~D',$tail,$m) && !$mine) {
            $before=isset($m[1])?$this->db->required('TrackingRecord','id=? AND studentId=?',[$m[1],$id],true):null;
            if ($method==='DELETE' && $before) {
                $this->db->delete('TrackingRecord',$before['id']); $this->history($id,'Registro excluído',['before'=>$before]); return ['ok'=>true];
            }
            if (($method==='POST' && !$before)||($method==='PUT' && $before)) {
                $input=$this->validation->parse('recordSchema',$body);
                $data=$this->validation->parse($input['kind'].'Schema',$input['data']);
                if ($input['kind']==='physical') ensure(($data['weight']??null)!==null || ($data['waist']??null)!==null || ($data['notes']??'')!=='','Registre medida ou observação');
                if ($input['kind']==='technical') ensure(count(array_unique(array_column($data['criteria'],'criterion')))===13,'Critérios duplicados');
                ensure(!$before || $before['kind']===$input['kind'],'Tipo de registro não pode mudar');
                $payload=['kind'=>$input['kind'],'date'=>$input['date'],'data'=>$data];
                $row=$before?$this->db->update('TrackingRecord',$before['id'],$payload):$this->db->create('TrackingRecord',[...$payload,'studentId'=>$id]);
                $this->history($id,$before?'Registro corrigido':'Registro adicionado',$before?['before'=>$before]:['recordId'=>$row['id'],'kind'=>$row['kind'],'date'=>$row['date']]);
                if (!$before) $this->status=201; return $row;
            }
        }
        throw new HttpError(404,'Recurso não encontrado');
    }
}
