package com.liontech.project.common;

import com.liontech.project.domain.Member;
import com.liontech.project.domain.Resource;
import com.liontech.project.domain.ResourceStatus;
import com.liontech.project.repository.MemberRepository;
import com.liontech.project.repository.ResourceRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final MemberRepository memberRepository;
    private final ResourceRepository resourceRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${seed.admin-password}")
    private String adminPassword;

    @Value("${seed.user-password}")
    private String userPassword;

    @Override
    @Transactional      // 안의 작업 하나로 묶기, 3개 중 하나라도 실패하면 다 취소
    public void run(String... args){    // 앱이 켜지면 Spring이 이 메서드를 자동으로 한 번 부름
        seedMembers();
        seedResources();
    }


    private void seedMembers() {
        if (memberRepository.count() > 0) {
            log.info("회원 시드 데이터가 이미 있습니다.");
            return;
        }

        memberRepository.save(Member.admin("admin@company.com",
                passwordEncoder.encode(adminPassword), "총무 관리자"));

        memberRepository.save(Member.user("user1@company.com",
                passwordEncoder.encode(userPassword), "직원1"));

        memberRepository.save(Member.user("user2@company.com",
                passwordEncoder.encode(userPassword), "직원2"));
    }

    // 자원이 비어 있을 때만: 회의실 6개(소·중·대 2개씩), 장비 5종 9대 (requirements 5-5)
    private void seedResources(){
        if(resourceRepository.count() > 0) {
            log.info("자원 시드 데이터가 이미 있습니다.");
            return;
        }

        List<Resource> resources = new ArrayList<>();

        // ===== 회의실 6개 =====
        resources.add(room("소회의실 A", "4인용 소회의실", "3층 301호", 4, "화이트보드"));
        resources.add(room("소회의실 B", "4인용 소회의실", "3층 302호", 4, "화이트보드"));
        resources.add(room("중회의실 A", "8인용 중회의실", "4층 401호", 8, "화이트보드,대형 모니터"));
        Resource midRoomB = room("중회의실 B", "8인용 중회의실", "4층 402호", 8, "화이트보드,대형 모니터");
        midRoomB.changeStatus(ResourceStatus.MAINTENANCE);   // 점검 중 (시연용)
        resources.add(midRoomB);
        resources.add(room("대회의실 A", "20인용 대회의실", "5층 501호", 20, "화이트보드,대형 모니터,빔프로젝터"));
        resources.add(room("대회의실 B", "20인용 대회의실", "5층 502호", 20, "화이트보드,대형 모니터,빔프로젝터"));

        // ===== 공용 장비 5종 9대 =====
        resources.add(equip("노트북-01", "노트북", "MacBook Pro 14", "NB-001"));
        resources.add(equip("노트북-02", "노트북", "MacBook Pro 14", "NB-002"));
        resources.add(equip("빔프로젝터-01", "빔프로젝터", "EPSON EB-2250U", "BP-001"));
        Resource projector2 = equip("빔프로젝터-02", "빔프로젝터", "EPSON EB-2250U", "BP-002");
        projector2.changeStatus(ResourceStatus.UNAVAILABLE);   // 사용 불가 (시연용)
        resources.add(projector2);
        resources.add(equip("DSLR-01", "DSLR 카메라", "Canon EOS R6", "DS-001"));
        resources.add(equip("테스트단말기-01", "테스트 단말기", "Galaxy S24", "TD-001"));
        resources.add(equip("테스트단말기-02", "테스트 단말기", "iPhone 15", "TD-002"));
        resources.add(equip("마이크-01", "회의용 마이크", "Shure MV7", "MC-001"));
        resources.add(equip("마이크-02", "회의용 마이크", "Shure MV7", "MC-002"));

        resourceRepository.saveAll(resources);
        log.info("자원 시드 생성 완료: 회의실 6개, 장비 9대");
    }

    // 회의실 하나 만들기
    private Resource room(String name, String description, String location,
                          int capacity, String amenities) {
        return Resource.meetingRoom(name, description, location, capacity, amenities);
    }

    // 장비 하나 만들기 (장비는 모두 2층 비품실 보관)
    private Resource equip(String name, String category, String modelName, String serialNumber) {
        return Resource.equipment(name, category + " (공용)", "2층 비품실",
                category, modelName, serialNumber);
    }

}
